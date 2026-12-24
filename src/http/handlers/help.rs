use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::mail;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::ValidRequest;
use serde::Serialize;

use crate::mail::{SupportRequestMail, SupportTicketReplyMail, send_non_blocking};
use crate::models::{HelpRequest, HelpRequestReply, User};

#[laravel::input]
#[validate(anyone)]
pub struct HelpRequestForm {
    #[validate(required, max_length(150))]
    pub subject: String,
    #[validate(required, max_length(100))]
    pub name: String,
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[validate(required, max_length(5000))]
    pub message: String,
    #[validate(file, image, mimes("jpg", "jpeg", "png", "webp"), max_kilobytes(4096))]
    pub image: Option<UploadedFile>,
}

#[laravel::input]
#[validate(anyone)]
pub struct TicketReplyForm {
    #[validate(required, max_length(5000))]
    pub message: String,
    #[validate(max_length(64))]
    pub token: Option<String>,
    #[validate(file, image, mimes("jpg", "jpeg", "png", "webp"), max_kilobytes(4096))]
    pub image: Option<UploadedFile>,
}

#[laravel::input]
#[validate(anyone)]
pub struct TicketStatusForm {
    #[validate(required, max_length(20))]
    pub status: String,
    #[validate(max_length(64))]
    pub token: Option<String>,
}

#[laravel::query]
pub struct TicketTokenQuery {
    pub token: Option<String>,
}

#[laravel::query]
pub struct AdminTicketFilters {
    pub status: Option<String>,
}

#[derive(Serialize)]
struct TicketSummary {
    id: String,
    ticket_code: String,
    subject: String,
    status: String,
    name: String,
    email: String,
    created_at: laravel::time::Timestamp,
    last_reply_at: Option<laravel::time::Timestamp>,
}

impl From<HelpRequest> for TicketSummary {
    fn from(ticket: HelpRequest) -> Self {
        let fallback_code = format!("TCK-{}", ticket.id);
        Self {
            id: ticket.id,
            ticket_code: ticket.ticket_code.unwrap_or(fallback_code),
            subject: ticket.subject,
            status: ticket.status,
            name: ticket.name,
            email: ticket.email,
            created_at: ticket.created_at,
            last_reply_at: ticket.last_reply_at,
        }
    }
}

pub async fn index(request: Request) -> laravel::Result<Page> {
    let user: Option<User> = request.user().await?;
    let is_admin = user.as_ref().is_some_and(User::is_superadmin);
    let tickets: Vec<TicketSummary> = if let Some(ref u) = user {
        HelpRequest::query()
            .filter(HelpRequest::user_id.eq(u.id.clone()))
            .order_by(HelpRequest::last_reply_at.desc())
            .order_by(HelpRequest::id.desc())
            .limit(50)
            .get()
            .await?
            .into_iter()
            .map(TicketSummary::from)
            .collect()
    } else {
        Vec::new()
    };

    Ok(inertia::render("Public/Help", props! { tickets, is_admin }))
}

pub async fn send(input: ValidRequest<HelpRequestForm>) -> laravel::Result<Redirect> {
    let auth_user: Option<User> = input.request().user().await?;
    let subject = input.subject.trim().to_owned();
    let name = input.name.trim().to_owned();
    let email = input.email.trim().to_owned();
    let message = input.message.trim().to_owned();
    let image_path = match input.image.clone() {
        Some(image) => Some(image.store("help-requests").disk("local").await?),
        None => None,
    };

    let uuid = laravel::str::uuid().to_string().replace('-', "");
    let ticket_code = format!("TCK-{}", &uuid[..8].to_ascii_uppercase());
    let access_token = laravel::str::uuid().to_string().replace('-', "");
    let now = laravel::now();

    let ticket = create!(HelpRequest {
        id: crate::support::ids::next_id("help_requests").await?,
        user_id: auth_user.as_ref().map(|u| u.id.clone()),
        ticket_code: Some(ticket_code.clone()),
        access_token: Some(access_token.clone()),
        subject: subject.clone(),
        status: "open",
        name: name.clone(),
        email: email.clone(),
        message: message.clone(),
        image_path,
        last_reply_at: Some(now),
    })
    .await?;

    if let Err(error) = mail::to("support@petcah.com")
        .send(SupportRequestMail {
            ticket_code: ticket_code.clone(),
            subject,
            name,
            email,
            message,
        })
        .await
    {
        tracing::error!(%error, "Failed to notify Petcah support about a saved help ticket");
    }

    let destination = if auth_user.is_some() {
        format!("/bantuan/tiket/{ticket_code}")
    } else {
        format!(
            "/bantuan/tiket/{ticket_code}?token={}",
            ticket.access_token.as_deref().unwrap_or(&access_token)
        )
    };

    inertia::flash(
        "status",
        format!("Tiket bantuan {ticket_code} berhasil dibuat. Kamu dapat memantau dan membalas tiket di halaman ini."),
    )?;
    Ok(Redirect::to(destination))
}

pub async fn show(
    Params(code): Params<String>,
    Query(query): Query<TicketTokenQuery>,
    request: Request,
) -> laravel::Result<Page> {
    let user: Option<User> = request.user().await?;
    let ticket = find_ticket_by_code(&code).await?;
    let is_admin = authorize_ticket(&ticket, user.as_ref(), query.token.as_deref())?;

    let replies = HelpRequestReply::query()
        .filter(HelpRequestReply::help_request_id.eq(ticket.id.clone()))
        .order_by(HelpRequestReply::created_at.asc())
        .order_by(HelpRequestReply::id.asc())
        .get()
        .await?;

    let ticket_code = ticket
        .ticket_code
        .clone()
        .unwrap_or_else(|| format!("TCK-{}", ticket.id));
    let guest_token = if user.is_none() {
        query.token.filter(|t| !t.trim().is_empty())
    } else {
        None
    };

    Ok(inertia::render(
        "Public/HelpTicket",
        props! {
            ticket,
            ticket_code,
            replies,
            is_admin,
            guest_token,
        },
    ))
}

pub async fn reply(
    Params(code): Params<String>,
    Query(query): Query<TicketTokenQuery>,
    input: ValidRequest<TicketReplyForm>,
) -> laravel::Result<Redirect> {
    let user: Option<User> = input.request().user().await?;
    let mut ticket = find_ticket_by_code(&code).await?;
    let token = input.token.as_deref().or(query.token.as_deref());
    let is_admin = authorize_ticket(&ticket, user.as_ref(), token)?;

    let message = input.message.trim().to_owned();
    let image_path = match input.image.clone() {
        Some(image) => Some(image.store("help-requests/replies").disk("local").await?),
        None => None,
    };

    let sender_type = if is_admin { "admin" } else { "user" };
    let sender_name = if let Some(ref u) = user {
        if is_admin {
            format!("{} (Tim Support)", u.name)
        } else {
            u.name.clone()
        }
    } else {
        ticket.name.clone()
    };

    create!(HelpRequestReply {
        id: crate::support::ids::next_id("help_request_replies").await?,
        help_request_id: ticket.id.clone(),
        user_id: user.as_ref().map(|u| u.id.clone()),
        sender_type,
        sender_name: sender_name.clone(),
        message: message.clone(),
        image_path,
    })
    .await?;

    let next_status = if is_admin { "answered" } else { "open" };
    let now = laravel::now();
    update!(ticket {
        status: next_status,
        last_reply_at: Some(now),
    })
    .await?;

    let ticket_code = ticket
        .ticket_code
        .clone()
        .unwrap_or_else(|| format!("TCK-{}", ticket.id));
    let app_url = laravel::config().app.url.trim_end_matches('/').to_owned();
    let ticket_url = match ticket.access_token.as_deref() {
        Some(tok) if !tok.is_empty() => format!("{app_url}/bantuan/tiket/{ticket_code}?token={tok}"),
        _ => format!("{app_url}/bantuan/tiket/{ticket_code}"),
    };

    if is_admin {
        send_non_blocking(
            ticket.email.clone(),
            SupportTicketReplyMail {
                ticket_code: ticket_code.clone(),
                subject: ticket.subject.clone(),
                sender_name,
                sender_role: "Tim Support Petcah".to_owned(),
                message,
                ticket_url,
            },
        )
        .await;
    } else {
        send_non_blocking(
            "support@petcah.com".to_owned(),
            SupportTicketReplyMail {
                ticket_code: ticket_code.clone(),
                subject: ticket.subject.clone(),
                sender_name,
                sender_role: "Pengguna".to_owned(),
                message,
                ticket_url: format!("{app_url}/bantuan/tiket/{ticket_code}"),
            },
        )
        .await;
    }

    inertia::flash("status", "Balasan berhasil dikirim.")?;
    Ok(Redirect::to(ticket_redirect_url(&ticket_code, token)))
}

pub async fn update_status(
    Params(code): Params<String>,
    Query(query): Query<TicketTokenQuery>,
    input: ValidRequest<TicketStatusForm>,
) -> laravel::Result<Redirect> {
    let user: Option<User> = input.request().user().await?;
    let mut ticket = find_ticket_by_code(&code).await?;
    let token = input.token.as_deref().or(query.token.as_deref());
    let is_admin = authorize_ticket(&ticket, user.as_ref(), token)?;

    let next_status = input.status.trim();
    let allowed = if is_admin {
        matches!(next_status, "open" | "answered" | "closed")
    } else {
        matches!(next_status, "open" | "closed")
    };
    if !allowed {
        return Err(laravel::abort(422));
    }

    update!(ticket { status: next_status }).await?;

    let ticket_code = ticket
        .ticket_code
        .clone()
        .unwrap_or_else(|| format!("TCK-{}", ticket.id));
    let label = match next_status {
        "closed" => "Tiket ditandai selesai.",
        "answered" => "Status tiket diubah menjadi dibalas.",
        _ => "Tiket dibuka kembali.",
    };
    inertia::flash("status", label)?;
    Ok(Redirect::to(ticket_redirect_url(&ticket_code, token)))
}

pub async fn admin_index(
    Authenticated(user): Authenticated<User>,
    Query(filters): Query<AdminTicketFilters>,
) -> laravel::Result<Page> {
    if !user.is_superadmin() {
        return Err(laravel::abort(403));
    }

    let active_status = filters
        .status
        .as_deref()
        .map(str::trim)
        .filter(|s| matches!(*s, "open" | "answered" | "closed"))
        .unwrap_or("all")
        .to_owned();

    let tickets: Vec<TicketSummary> = if active_status == "all" {
        HelpRequest::query()
            .order_by(HelpRequest::last_reply_at.desc())
            .order_by(HelpRequest::id.desc())
            .limit(100)
            .get()
            .await?
            .into_iter()
            .map(TicketSummary::from)
            .collect()
    } else {
        HelpRequest::query()
            .filter(HelpRequest::status.eq(active_status.as_str()))
            .order_by(HelpRequest::last_reply_at.desc())
            .order_by(HelpRequest::id.desc())
            .limit(100)
            .get()
            .await?
            .into_iter()
            .map(TicketSummary::from)
            .collect()
    };

    Ok(inertia::render(
        "Help/Admin",
        props! { tickets, active_status },
    ))
}

pub async fn attachment(
    Params(code): Params<String>,
    Query(query): Query<TicketTokenQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let user: Option<User> = request.user().await?;
    let ticket = find_ticket_by_code(&code).await?;
    authorize_ticket(&ticket, user.as_ref(), query.token.as_deref())?;

    let path = ticket.image_path.ok_or_else(|| laravel::abort(404))?;
    serve_local_image(&path).await
}

pub async fn reply_attachment(
    Params((code, reply_id)): Params<(String, String)>,
    Query(query): Query<TicketTokenQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let user: Option<User> = request.user().await?;
    let ticket = find_ticket_by_code(&code).await?;
    authorize_ticket(&ticket, user.as_ref(), query.token.as_deref())?;

    let reply = HelpRequestReply::find(reply_id).await?.or_abort(404)?;
    if reply.help_request_id != ticket.id {
        return Err(laravel::abort(404));
    }
    let path = reply.image_path.ok_or_else(|| laravel::abort(404))?;
    serve_local_image(&path).await
}

async fn find_ticket_by_code(code: &str) -> laravel::Result<HelpRequest> {
    let normalized = code.trim().to_ascii_uppercase();
    HelpRequest::query()
        .filter(HelpRequest::ticket_code.eq(normalized))
        .first()
        .await?
        .or_abort(404)
}

fn authorize_ticket(ticket: &HelpRequest, user: Option<&User>, token: Option<&str>) -> laravel::Result<bool> {
    if let Some(u) = user {
        if u.is_superadmin() {
            return Ok(true);
        }
        if ticket.user_id.as_deref() == Some(u.id.as_str()) {
            return Ok(false);
        }
    }
    if let (Some(expected), Some(provided)) = (ticket.access_token.as_deref(), token) {
        if !expected.is_empty() && expected == provided.trim() {
            return Ok(false);
        }
    }
    Err(laravel::abort(404))
}

fn ticket_redirect_url(ticket_code: &str, token: Option<&str>) -> String {
    match token.map(str::trim).filter(|t| !t.is_empty()) {
        Some(t) => format!("/bantuan/tiket/{ticket_code}?token={t}"),
        None => format!("/bantuan/tiket/{ticket_code}"),
    }
}

async fn serve_local_image(path: &str) -> laravel::Result<Response> {
    let bytes = laravel::storage::disk("local")?.get(path).await?;
    let lower = path.to_ascii_lowercase();
    let content_type = if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else {
        "application/octet-stream"
    };

    Ok(Response::new(bytes).with_headers([
        ("Content-Type", content_type),
        ("X-Content-Type-Options", "nosniff"),
        ("Content-Disposition", "inline"),
    ]))
}
