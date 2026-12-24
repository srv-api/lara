use laravel::db;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::{Value, json};

use crate::models::{EventRegistration, ObsOverlay, Tip, User};
use crate::services::midtrans::{
    client_key, confirm_paid_registration, create_snap_transaction, fail_pending_registration,
    fetch_transaction_status, format_rupiah, is_failed_payload, is_settlement_payload, snap_js_url,
    verify_webhook_signature,
};

#[laravel::input]
#[validate(anyone)]
pub struct TipForm {
    #[validate(required, min_length(1), max_length(50))]
    pub donor_name: String,
    #[transform(lowercase)]
    #[validate(email, max_length(100))]
    pub donor_email: Option<String>,
    #[validate(min_value(1000), max_value(10000000))]
    pub amount: i32,
    #[validate(required, min_length(1), max_length(200))]
    pub message: String,
    pub priority: Option<bool>,
    pub agree_age: Option<bool>,
    pub agree_terms: Option<bool>,
    #[validate(max_length(500))]
    pub media_share_url: Option<String>,
    #[validate(max_length(30))]
    pub media_share_type: Option<String>,
    pub media_start_seconds: Option<i32>,
    #[validate(file, max_kilobytes(10240))]
    pub media_file: Option<UploadedFile>,
}

async fn creator(slug: &str) -> laravel::Result<User> {
    User::query()
        .filter(User::name.eq(slug.to_owned()) | User::creator.eq(slug.to_owned()))
        .first()
        .await?
        .or_abort(404)
}

#[derive(Serialize)]
struct PublicTipCreator {
    id: i64,
    name: String,
    creator: Option<String>,
    avatar: Option<String>,
}

#[derive(Serialize)]
struct PublicTipOverlay {
    media_share_enabled: bool,
    media_share_types: Vec<String>,
    headline: Option<String>,
    subtext: Option<String>,
}

pub async fn show(Params(slug): Params<String>) -> laravel::Result<Page> {
    let user = creator(&slug).await?;
    let overlay = ObsOverlay::query()
        .filter(ObsOverlay::user_id.eq(user.id))
        .first()
        .await?;

    let public_creator = PublicTipCreator {
        id: user.id,
        name: user.name,
        creator: user.creator,
        avatar: user.avatar,
    };
    let public_overlay = overlay.map(|overlay| PublicTipOverlay {
        media_share_enabled: overlay.media_share_enabled,
        media_share_types: overlay
            .media_share_types
            .and_then(|value| serde_json::from_value(value).ok())
            .unwrap_or_default(),
        headline: overlay.headline,
        subtext: overlay.subtext,
    });

    Ok(inertia::render(
        "Tip/Show",
        props! {
            creator => public_creator,
            overlay => public_overlay,
            client_key => client_key(),
            snap_js_url => snap_js_url(),
        },
    ))
}

pub async fn charge(Params(slug): Params<String>, Valid(form): Valid<TipForm>) -> laravel::Result<Json<Value>> {
    if !form.agree_age.unwrap_or(false) || !form.agree_terms.unwrap_or(false) {
        return Ok(Json(json!({
            "success": false,
            "message": "Harap setujui konfirmasi usia dan syarat & ketentuan."
        })));
    }

    let user = creator(&slug).await?;
    let media_kind = form.media_share_type.as_deref().filter(|kind| !kind.trim().is_empty());
    let media_url = form.media_share_url.as_deref().filter(|url| !url.trim().is_empty());
    let mut media_path = None;
    let media = if let Some(kind) = media_kind {
        let overlay = ObsOverlay::query()
            .filter(ObsOverlay::user_id.eq(user.id))
            .first()
            .await?;
        let enabled_types: Vec<String> = overlay
            .filter(|overlay| overlay.media_share_enabled)
            .and_then(|overlay| overlay.media_share_types)
            .and_then(|value| serde_json::from_value(value).ok())
            .unwrap_or_default();
        if !["tebak_gambar", "youtube", "tiktok", "instagram", "voice_note"].contains(&kind)
            || !enabled_types.iter().any(|enabled| enabled == kind)
        {
            return Err(laravel::abort(422));
        }

        match kind {
            "tebak_gambar" => {
                if media_url.is_some() {
                    return Err(laravel::abort(422));
                }
                let file = form.media_file.as_ref().ok_or_else(|| laravel::abort(422))?;
                let bytes = file.bytes().await?;
                if !matches!(file.content_type(), Some("image/jpeg" | "image/png" | "image/webp"))
                    || !is_valid_image_bytes(&bytes)
                {
                    return Err(laravel::abort(422));
                }
                media_path = Some(file.store("media-share").disk("local").await?);
                Some((kind.to_owned(), String::new()))
            }
            "voice_note" => {
                if media_url.is_some() {
                    return Err(laravel::abort(422));
                }
                let file = form.media_file.as_ref().ok_or_else(|| laravel::abort(422))?;
                let bytes = file.bytes().await?;
                if !matches!(
                    file.content_type(),
                    Some("audio/mpeg" | "audio/mp4" | "audio/webm" | "audio/ogg" | "audio/wav" | "audio/x-wav")
                ) || !is_valid_audio_bytes(&bytes)
                {
                    return Err(laravel::abort(422));
                }
                media_path = Some(file.store("media-share").disk("local").await?);
                Some((kind.to_owned(), String::new()))
            }
            _ => {
                let Some(url) = media_url else {
                    return Err(laravel::abort(422));
                };
                if form.media_file.is_some() || !valid_media_url(kind, url) {
                    return Err(laravel::abort(422));
                }
                Some((kind.to_owned(), url.trim().to_owned()))
            }
        }
    } else if media_url.is_some() || form.media_file.is_some() {
        return Err(laravel::abort(422));
    } else {
        None
    };
    let priority = form.priority.unwrap_or(false);
    let base_amount = form.amount;
    if priority && base_amount > 9_990_000 {
        return Err(laravel::abort(422));
    }
    let amount = base_amount + if priority { 10_000 } else { 0 };
    let order_id = format!(
        "TIP-{}-{}",
        user.id,
        laravel::str::uuid().to_string().replace('-', "").to_ascii_uppercase()
    );
    let creator_name = user.creator.clone().unwrap_or(user.name.clone());
    let snap = create_snap_transaction(
        &order_id,
        i64::from(amount),
        "PETCAH-TIP",
        &format!("Dukungan untuk {creator_name}"),
        &form.donor_name.trim(),
        form.donor_email.as_deref(),
        None,
        None,
    )
    .await;
    let snap = match snap {
        Ok(snap) => snap,
        Err(error) => {
            if let Some(path) = &media_path {
                let _ = laravel::storage::disk("local")?.delete(path).await;
            }
            return Err(error);
        }
    };

    let snap_token = snap["token"].as_str().map(str::to_owned);
    let snap_redirect_url = snap["redirect_url"].as_str().map(str::to_owned);

    let stored_media_path = media_path.clone();
    let tip = create!(Tip {
        id: crate::support::ids::next_id("tips").await?,
        user_id: user.id,
        donor_name: form.donor_name.trim().to_owned(),
        donor_email: form.donor_email,
        amount,
        message: Some(form.message.trim().to_owned()),
        order_id: order_id.clone(),
        payment_type: "snap",
        snap_token: snap_token.clone(),
        snap_redirect_url: snap_redirect_url.clone(),
        status: "pending",
        media_url: media_path.or_else(|| media.as_ref().map(|(_, url)| url.clone())),
        media_type: media.map(|(kind, _)| kind),
        media_start_seconds: match media_kind {
            Some("youtube") => Some(form.media_start_seconds.unwrap_or(14).clamp(0, 86_400)),
            Some("tiktok") => Some(0),
            _ => None,
        },
        media_duration_seconds: match media_kind {
            Some("youtube" | "tiktok") => Some((base_amount / 100).clamp(1, 300)),
            _ => None,
        },
        is_priority: priority,
    })
    .await;
    let tip = match tip {
        Ok(tip) => tip,
        Err(error) => {
            if let Some(path) = &stored_media_path {
                let _ = laravel::storage::disk("local")?.delete(path).await;
            }
            return Err(error);
        }
    };

    Ok(Json(json!({
        "success": true,
        "id": tip.id,
        "order_id": order_id,
        "snap_token": snap_token,
        "redirect_url": snap_redirect_url,
        "amount": amount,
        "formatted": format_rupiah(i64::from(amount)),
        "status_url": format!("/tip/status/{}", tip.order_id),
    })))
}

pub async fn media(Params(order_id): Params<String>) -> laravel::Result<Response> {
    let tip = Tip::query()
        .filter(Tip::order_id.eq(order_id) & Tip::status.eq("settlement"))
        .first()
        .await?
        .or_abort(404)?;
    let path = tip.media_url.ok_or_else(|| laravel::abort(404))?;
    if !path.starts_with("media-share/") || path.contains("..") {
        return Err(laravel::abort(404));
    }

    let extension = std::path::Path::new(&path)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default();
    let content_type = match (tip.media_type.as_deref(), extension) {
        (Some("tebak_gambar"), "jpg" | "jpeg") => "image/jpeg",
        (Some("tebak_gambar"), "png") => "image/png",
        (Some("tebak_gambar"), "webp") => "image/webp",
        (Some("voice_note"), "mp3") => "audio/mpeg",
        (Some("voice_note"), "m4a" | "mp4") => "audio/mp4",
        (Some("voice_note"), "webm") => "audio/webm",
        (Some("voice_note"), "ogg") => "audio/ogg",
        (Some("voice_note"), "wav") => "audio/wav",
        _ => return Err(laravel::abort(404)),
    };
    let bytes = laravel::storage::disk("local")?
        .get_with_limit(&path, 10 * 1024 * 1024)
        .await?;
    Ok(Response::new(bytes).with_headers([
        ("Content-Type", content_type),
        ("X-Content-Type-Options", "nosniff"),
        ("Cache-Control", "private, no-store"),
    ]))
}

async fn settle_tip(order_id: &str, payload: Value) -> laravel::Result<Tip> {
    db::transaction(async |_| {
        let mut tip = Tip::query()
            .filter(Tip::order_id.eq(order_id.to_owned()))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        if tip.status != "settlement" {
            update!(tip {
                status: "settlement",
                raw_response: Some(payload),
            })
            .await?;
            if let Some(mut overlay) = ObsOverlay::query()
                .filter(ObsOverlay::user_id.eq(tip.user_id))
                .lock_for_update()
                .first()
                .await?
            {
                update!(overlay {
                    goal_current: overlay.goal_current.saturating_add(tip.amount)
                })
                .await?;
            }
        }
        Ok(tip)
    })
    .await
}

async fn fail_tip(order_id: &str, status: &str, payload: Value) -> laravel::Result<Tip> {
    db::transaction(async |_| {
        let mut tip = Tip::query()
            .filter(Tip::order_id.eq(order_id.to_owned()))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        if tip.status == "pending" {
            update!(tip {
                status: status.to_owned(),
                raw_response: Some(payload),
            })
            .await?;
        }
        Ok(tip)
    })
    .await
}

fn is_valid_image_bytes(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0xFF, 0xD8, 0xFF])
        || bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
        || (bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP")
}

fn is_valid_audio_bytes(bytes: &[u8]) -> bool {
    bytes.starts_with(b"ID3")
        || (bytes.len() >= 2 && bytes[0] == 0xFF && (bytes[1] & 0xE0) == 0xE0)
        || bytes.starts_with(b"OggS")
        || bytes.starts_with(&[0x1A, 0x45, 0xDF, 0xA3])
        || (bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WAVE")
        || (bytes.len() >= 8 && &bytes[4..8] == b"ftyp")
}

fn valid_media_url(kind: &str, value: &str) -> bool {
    let Some(rest) = value.trim().strip_prefix("https://") else {
        return false;
    };
    let host = rest
        .split(['/', '?', '#'])
        .next()
        .unwrap_or_default()
        .split(':')
        .next()
        .unwrap_or_default()
        .trim_end_matches('.')
        .to_ascii_lowercase();
    let on_host = |domain: &str| host == domain || host.ends_with(&format!(".{domain}"));
    match kind {
        "youtube" => on_host("youtube.com") || on_host("youtu.be"),
        "tiktok" => on_host("tiktok.com"),
        "instagram" => on_host("instagram.com"),
        "tebak_gambar" | "voice_note" => !host.is_empty(),
        _ => false,
    }
}

pub async fn status(Params(order_id): Params<String>) -> laravel::Result<Json<Value>> {
    let mut tip = Tip::query()
        .filter(Tip::order_id.eq(order_id.clone()))
        .first()
        .await?
        .or_abort(404)?;

    if tip.status == "pending" {
        if let Some(payload) = fetch_transaction_status(&order_id).await? {
            if is_settlement_payload(&payload, f64::from(tip.amount)) {
                settle_tip(&order_id, payload).await?;
            } else if let Some(failed) = is_failed_payload(&payload) {
                fail_tip(&order_id, failed, payload).await?;
            }
        }
    }

    tip = Tip::query()
        .filter(Tip::order_id.eq(order_id))
        .first()
        .await?
        .or_abort(404)?;

    let settled = tip.status == "settlement";
    Ok(Json(json!({
        "success": true,
        "order_id": tip.order_id,
        "status": tip.status,
        "is_paid": settled,
        "amount": tip.amount,
        "donor_name": tip.donor_name,
    })))
}

pub async fn webhook(Json(payload): Json<Value>) -> laravel::Result<Json<Value>> {
    let order_id = payload["order_id"].as_str().unwrap_or_default().to_owned();
    let status_code = payload["status_code"].as_str().unwrap_or_default().to_owned();
    let gross_amount = payload["gross_amount"].as_str().unwrap_or_default().to_owned();
    let signature = payload["signature_key"].as_str().unwrap_or_default();

    if !verify_webhook_signature(&order_id, &status_code, &gross_amount, signature) {
        return Err(laravel::abort(403));
    }

    if order_id.starts_with("EVTPAY-") {
        if let Some(registration) = EventRegistration::query()
            .filter(EventRegistration::order_id.eq(order_id.clone()))
            .first()
            .await?
        {
            let expected = registration.total_amount.to_string().parse::<f64>().unwrap_or_default();
            if is_settlement_payload(&payload, expected) {
                let _ = confirm_paid_registration(registration.id, Some(payload)).await?;
            } else if let Some(failed) = is_failed_payload(&payload) {
                let _ = fail_pending_registration(registration.id, failed, payload).await?;
            }
        }
    } else if let Some(tip) = Tip::query().filter(Tip::order_id.eq(order_id)).first().await? {
        if is_settlement_payload(&payload, f64::from(tip.amount)) {
            settle_tip(&tip.order_id, payload).await?;
        } else if let Some(failed) = is_failed_payload(&payload) {
            fail_tip(&tip.order_id, failed, payload).await?;
        }
    }

    Ok(Json(json!({ "status": "ok" })))
}
