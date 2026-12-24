use laravel::auth::{Authenticated, MustVerifyEmail};
use laravel::inertia::{self, Page, props};
use laravel::mail;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::Serialize;
use sha2::{Digest, Sha256};

use crate::mail::EventTeamInvitationMail;
use crate::models::{Event, EventInvitation, EventMember, User};

pub const EVENT_MANAGER: &str = "event_manager";
pub const ATTENDEE_MANAGER: &str = "attendee_manager";
pub const CHECKIN_STAFF: &str = "checkin_staff";

#[derive(Serialize)]
struct MemberView {
    id: String,
    user_id: String,
    name: String,
    email: String,
    role: String,
    expires_at: Option<String>,
}

#[derive(Serialize)]
struct InvitationView {
    id: String,
    email: String,
    role: String,
    status: String,
    expires_at: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct InviteInput {
    #[transform(lowercase)]
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[validate(required, max_length(30))]
    pub role: String,
    pub expires_at: Timestamp,
}

#[laravel::input]
#[validate(authenticated)]
pub struct AcceptInput {
    #[validate(required, max_length(36))]
    pub token: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateMemberInput {
    #[validate(required, max_length(30))]
    pub role: String,
    pub expires_at: Timestamp,
}

pub async fn role_for(event: &Event, user: &User) -> laravel::Result<Option<String>> {
    if event.user_id == user.id {
        return Ok(Some("owner".to_owned()));
    }
    let member = EventMember::query()
        .filter(EventMember::event_id.eq(event.id.clone()) & EventMember::user_id.eq(user.id.clone()))
        .first()
        .await?;
    Ok(member.and_then(|member| {
        if member
            .expires_at
            .is_some_and(|expires| expires <= laravel::now().into())
        {
            None
        } else {
            Some(member.role)
        }
    }))
}

pub async fn authorize_event_edit(event: &Event, user: &User) -> laravel::Result<()> {
    if role_for(event, user)
        .await?
        .as_deref()
        .is_some_and(|role| role == "owner" || role == EVENT_MANAGER)
    {
        Ok(())
    } else {
        Err(laravel::abort(404))
    }
}

pub async fn authorize_attendees(event: &Event, user: &User) -> laravel::Result<String> {
    role_for(event, user).await?.ok_or_else(|| laravel::abort(404))
}

pub async fn index(Params(slug): Params<String>, Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let event = find_event(&slug).await?;
    ensure_owner(&event, &user)?;
    let members = EventMember::query()
        .filter(EventMember::event_id.eq(event.id.clone()))
        .order_by(EventMember::created_at.asc())
        .get()
        .await?;
    let mut team = Vec::with_capacity(members.len());
    for member in members {
        let account = User::find(&member.user_id).await?.or_abort(404)?;
        team.push(MemberView {
            id: member.id,
            user_id: member.user_id,
            name: account.name,
            email: account.email,
            role: member.role,
            expires_at: member.expires_at.map(|expires| expires.to_string()),
        });
    }
    let pending = EventInvitation::query()
        .filter(EventInvitation::event_id.eq(event.id.clone()) & EventInvitation::status.eq("pending"))
        .order_by(EventInvitation::created_at.desc())
        .get()
        .await?
        .into_iter()
        .map(|invitation| InvitationView {
            id: invitation.id,
            email: invitation.email,
            role: invitation.role,
            status: if invitation.expires_at <= laravel::now().into() {
                "expired".to_owned()
            } else {
                invitation.status
            },
            expires_at: invitation.expires_at.to_string(),
        })
        .collect::<Vec<_>>();
    Ok(inertia::render("Events/Access", props! { event, team, pending }))
}

pub async fn store(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<InviteInput>,
) -> laravel::Result<Redirect> {
    let event = find_event(&slug).await?;
    ensure_owner(&event, &user)?;
    if ![EVENT_MANAGER, ATTENDEE_MANAGER, CHECKIN_STAFF].contains(&form.role.as_str()) {
        invalid!(role => "Pilih peran tim yang tersedia.");
    }
    if form.expires_at <= laravel::now().into() {
        invalid!(expires_at => "Tanggal kedaluwarsa harus berada di masa depan.");
    }
    let invited_user = User::first_where(User::email.eq(form.email.clone())).await?;
    if !invited_user
        .as_ref()
        .is_some_and(|account| account.email_verified_at.is_some())
    {
        invalid!(email => "Email harus milik akun terdaftar yang sudah terverifikasi.");
    }
    if invited_user.as_ref().is_some_and(|account| account.id == event.user_id) {
        invalid!(email => "Pemilik event tidak perlu diundang sebagai anggota tim.");
    }
    let active_count = EventMember::query()
        .filter(EventMember::event_id.eq(event.id.clone()))
        .get()
        .await?
        .into_iter()
        .filter(|member| member.expires_at.is_none_or(|expires| expires > laravel::now().into()))
        .count();
    let pending_count = EventInvitation::query()
        .filter(EventInvitation::event_id.eq(event.id.clone()) & EventInvitation::status.eq("pending"))
        .get()
        .await?
        .into_iter()
        .filter(|invite| invite.expires_at > laravel::now().into())
        .count();
    let already_member = if let Some(account) = invited_user.as_ref() {
        EventMember::query()
            .filter(EventMember::event_id.eq(event.id.clone()) & EventMember::user_id.eq(account.id.clone()))
            .first()
            .await?
            .is_some()
    } else {
        false
    };
    if active_count + pending_count >= 10 && !already_member {
        invalid!(email => "Satu event maksimal memiliki 10 anggota tim aktif atau undangan.");
    }

    for mut existing in EventInvitation::query()
        .filter(
            EventInvitation::event_id.eq(event.id.clone())
                & EventInvitation::email.eq(form.email.clone())
                & EventInvitation::status.eq("pending"),
        )
        .get()
        .await?
    {
        update!(existing { status: "revoked" }).await?;
    }

    let token = laravel::str::uuid().to_string();
    let token_hash = hex::encode(Sha256::digest(token.as_bytes()));
    create!(EventInvitation {
        id: crate::support::ids::next_id("event_invitations").await?,
        event_id: event.id.clone(),
        email: form.email.clone(),
        role: form.role.clone(),
        token_hash,
        status: "pending",
        expires_at: form.expires_at,
        invited_by: Some(user.id.clone()),
        accepted_at: None::<Timestamp>,
    })
    .await?;

    let app_url = laravel::config().app.url.trim_end_matches('/').to_owned();
    mail::to(&form.email)
        .send(EventTeamInvitationMail {
            event_title: event.title.clone(),
            role_name: role_name(&form.role).to_owned(),
            inviter_name: user.name.clone(),
            expires_at: form.expires_at.to_string(),
            invitation_url: format!("{app_url}/event-invitations/{token}"),
        })
        .await?;
    inertia::flash("status", "Undangan dikirim. Akses aktif setelah anggota menerimanya.")?;
    Ok(Redirect::to(format!("/events/{}/access", event.slug)))
}

pub async fn show_invitation(Params(token): Params<String>, session: Session) -> laravel::Result<Page> {
    let invitation = find_invitation(&token).await?;
    if invitation.status != "pending" || invitation.expires_at <= laravel::now().into() {
        return Err(laravel::abort(404));
    }
    let event = Event::find(&invitation.event_id).await?.or_abort(404)?;
    session.put("event_invitation_token", &token);
    Ok(inertia::render(
        "Events/AcceptInvitation",
        props! { event_title => event.title, role => role_name(&invitation.role), email => invitation.email, token },
    ))
}

pub async fn accept(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<AcceptInput>,
) -> laravel::Result<Redirect> {
    let invitation = find_invitation(&form.token).await?;
    if invitation.status != "pending" || invitation.expires_at <= laravel::now().into() {
        return Err(laravel::abort(404));
    }
    if user.email.to_ascii_lowercase() != invitation.email.to_ascii_lowercase() || !user.has_verified_email() {
        return Err(laravel::abort(403));
    }
    if let Some(mut member) = EventMember::query()
        .filter(EventMember::event_id.eq(invitation.event_id.clone()) & EventMember::user_id.eq(user.id.clone()))
        .first()
        .await?
    {
        update!(member {
            role: invitation.role.clone(),
            expires_at: Some(invitation.expires_at)
        })
        .await?;
    } else {
        create!(EventMember {
            id: crate::support::ids::next_id("event_members").await?,
            event_id: invitation.event_id.clone(),
            user_id: user.id.clone(),
            role: invitation.role.clone(),
            invited_by: invitation.invited_by.clone(),
            expires_at: Some(invitation.expires_at),
        })
        .await?;
    }
    let mut invitation = invitation;
    update!(invitation {
        status: "accepted",
        accepted_at: Some(laravel::now())
    })
    .await?;
    inertia::flash("status", "Undangan diterima. Akses event Anda sekarang aktif.")?;
    Ok(Redirect::to("/events/my-events"))
}

pub async fn destroy(
    Params((slug, member_id)): Params<(String, String)>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let event = find_event(&slug).await?;
    ensure_owner(&event, &user)?;
    let member = EventMember::query()
        .filter(EventMember::id.eq(member_id) & EventMember::event_id.eq(event.id.clone()))
        .first()
        .await?
        .or_abort(404)?;
    member.delete().await?;
    inertia::flash("status", "Akses anggota tim dicabut.")?;
    Ok(Redirect::to(format!("/events/{}/access", event.slug)))
}

pub async fn update_member(
    Params((slug, member_id)): Params<(String, String)>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<UpdateMemberInput>,
) -> laravel::Result<Redirect> {
    let event = find_event(&slug).await?;
    ensure_owner(&event, &user)?;
    if ![EVENT_MANAGER, ATTENDEE_MANAGER, CHECKIN_STAFF].contains(&form.role.as_str()) {
        invalid!(role => "Pilih peran tim yang tersedia.");
    }
    if form.expires_at <= laravel::now().into() {
        invalid!(expires_at => "Tanggal kedaluwarsa harus berada di masa depan.");
    }
    let mut member = EventMember::query()
        .filter(EventMember::id.eq(member_id) & EventMember::event_id.eq(event.id.clone()))
        .first()
        .await?
        .or_abort(404)?;
    update!(member {
        role: form.role,
        expires_at: Some(form.expires_at)
    })
    .await?;
    inertia::flash("status", "Peran dan masa akses anggota diperbarui.")?;
    Ok(Redirect::to(format!("/events/{}/access", event.slug)))
}

pub async fn revoke_invitation(
    Params((slug, invitation_id)): Params<(String, String)>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let event = find_event(&slug).await?;
    ensure_owner(&event, &user)?;
    let mut invitation = EventInvitation::query()
        .filter(EventInvitation::id.eq(invitation_id) & EventInvitation::event_id.eq(event.id.clone()))
        .first()
        .await?
        .or_abort(404)?;
    update!(invitation { status: "revoked" }).await?;
    inertia::flash("status", "Undangan dicabut.")?;
    Ok(Redirect::to(format!("/events/{}/access", event.slug)))
}

async fn find_invitation(token: &str) -> laravel::Result<EventInvitation> {
    let token_hash = hex::encode(Sha256::digest(token.as_bytes()));
    EventInvitation::first_where(EventInvitation::token_hash.eq(token_hash))
        .await?
        .or_abort(404)
}

async fn find_event(slug: &str) -> laravel::Result<Event> {
    Event::first_where(Event::slug.eq(slug.to_owned())).await?.or_abort(404)
}

fn ensure_owner(event: &Event, user: &User) -> laravel::Result<()> {
    if event.user_id == user.id {
        Ok(())
    } else {
        Err(laravel::abort(404))
    }
}

fn role_name(role: &str) -> &'static str {
    match role {
        EVENT_MANAGER => "Pengelola Event",
        ATTENDEE_MANAGER => "Pengelola Peserta",
        CHECKIN_STAFF => "Petugas Check-in",
        _ => "Anggota Tim",
    }
}
