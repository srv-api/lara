use laravel::auth::Authenticated;
use laravel::cache;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::{Value, json};

use crate::models::{Link, ObsOverlay, Tip, User};
use crate::services::midtrans::format_rupiah;

#[derive(Serialize)]
struct PublicOverlay {
    theme: String,
    layout: String,
    accent_color: String,
    position: String,
    status_badge: Option<String>,
    headline: Option<String>,
    subtext: Option<String>,
    ticker_text: Option<String>,
    show_creator: bool,
    show_links: bool,
    show_qr: bool,
    show_ticker: bool,
    show_goal: bool,
    goal_title: Option<String>,
    goal_current: i32,
    goal_target: i32,
    media_share_enabled: bool,
    media_share_types: Vec<String>,
}

impl From<ObsOverlay> for PublicOverlay {
    fn from(value: ObsOverlay) -> Self {
        Self {
            theme: value.theme,
            layout: value.layout,
            accent_color: value.accent_color,
            position: value.position,
            status_badge: value.status_badge,
            headline: value.headline,
            subtext: value.subtext,
            ticker_text: value.ticker_text,
            show_creator: value.show_creator,
            show_links: value.show_links,
            show_qr: value.show_qr,
            show_ticker: value.show_ticker,
            show_goal: value.show_goal,
            goal_title: value.goal_title,
            goal_current: value.goal_current,
            goal_target: value.goal_target,
            media_share_enabled: value.media_share_enabled,
            media_share_types: value
                .media_share_types
                .and_then(|value| serde_json::from_value(value).ok())
                .unwrap_or_default(),
        }
    }
}

#[derive(Serialize)]
struct PublicAlert {
    id: String,
    donor_name: String,
    amount: i32,
    formatted_amount: String,
    message: Option<String>,
    media_type: Option<String>,
    media_url: Option<String>,
    media_start_seconds: Option<i32>,
    media_duration_seconds: Option<i32>,
    is_priority: bool,
}

#[derive(Serialize)]
struct PublicCreator {
    name: String,
    bio: Option<String>,
    profile_url: String,
    tip_url: String,
    short_url: String,
}

#[derive(Serialize)]
struct PublicLink {
    id: i64,
    title: String,
    url: String,
    slug: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct OverlayForm {
    #[validate(required, max_length(20))]
    pub theme: String,
    #[validate(required, max_length(20))]
    pub layout: String,
    #[validate(required, max_length(7))]
    pub accent_color: String,
    #[validate(required, max_length(30))]
    pub position: String,
    #[validate(max_length(40))]
    pub status_badge: Option<String>,
    #[validate(max_length(120))]
    pub headline: Option<String>,
    #[validate(max_length(200))]
    pub subtext: Option<String>,
    #[validate(max_length(500))]
    pub ticker_text: Option<String>,
    pub show_creator: bool,
    pub show_links: bool,
    pub show_qr: bool,
    pub show_ticker: bool,
    pub show_goal: bool,
    #[serde(default)]
    pub media_share_enabled: bool,
    #[serde(default)]
    pub media_share_types: Vec<String>,
    #[validate(max_length(100))]
    pub goal_title: Option<String>,
    #[validate(min_value(0), max_value(100000000))]
    pub goal_current: i32,
    #[validate(min_value(1), max_value(100000000))]
    pub goal_target: i32,
}

#[laravel::input]
#[validate(authenticated)]
pub struct TestAlertForm {
    #[validate(max_length(60))]
    pub donor_name: Option<String>,
    #[validate(min_value(1), max_value(100000000))]
    pub amount: Option<i32>,
    #[validate(max_length(255))]
    pub message: Option<String>,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let overlay = match ObsOverlay::query()
        .filter(ObsOverlay::user_id.eq(user.id))
        .first()
        .await?
    {
        Some(overlay) => overlay,
        None => {
            create!(ObsOverlay {
                id: crate::support::ids::next_id("obs_overlays").await?,
                user_id: user.id.clone(),
                token: laravel::str::uuid().to_string().replace('-', "")
            })
            .await?
        }
    };
    let tips = Tip::query()
        .filter(Tip::user_id.eq(user.id))
        .order_by(Tip::created_at.desc())
        .limit(50)
        .get()
        .await?
        .into_iter()
        .filter(|tip| !tip.order_id.starts_with("TEST-"))
        .take(15)
        .collect::<Vec<_>>();
    let overlay_url = format!("/overlay/{}", overlay.token);
    let slug = user
        .name
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .flat_map(char::to_lowercase)
        .collect::<String>();
    let tip_url = format!("{}/tip/{slug}", laravel::config().app.url.trim_end_matches('/'));
    Ok(inertia::render(
        "Obs/Settings",
        props! { overlay, tips, overlay_url, tip_url },
    ))
}

pub async fn update_settings(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<OverlayForm>,
) -> laravel::Result<Redirect> {
    let mut overlay = ObsOverlay::query()
        .filter(ObsOverlay::user_id.eq(user.id))
        .first()
        .await?
        .or_abort(404)?;
    if !["dark", "light", "glass", "neon"].contains(&form.theme.as_str())
        || !["card", "banner", "ticker", "compact"].contains(&form.layout.as_str())
        || !["top-left", "top-right", "bottom-left", "bottom-right", "center"].contains(&form.position.as_str())
        || !form.accent_color.starts_with('#')
        || form.accent_color.len() != 7
        || !form.accent_color[1..].chars().all(|c| c.is_ascii_hexdigit())
    {
        return Err(laravel::abort(422));
    }
    if form
        .media_share_types
        .iter()
        .any(|kind| !["tebak_gambar", "youtube", "tiktok", "instagram", "voice_note"].contains(&kind.as_str()))
    {
        return Err(laravel::abort(422));
    }
    update!(overlay {
        theme: form.theme,
        layout: form.layout,
        accent_color: form.accent_color,
        position: form.position,
        status_badge: form.status_badge,
        headline: form.headline,
        subtext: form.subtext,
        ticker_text: form.ticker_text,
        show_creator: form.show_creator,
        show_links: form.show_links,
        show_qr: form.show_qr,
        show_ticker: form.show_ticker,
        show_goal: form.show_goal,
        goal_title: form.goal_title,
        goal_current: form.goal_current,
        goal_target: form.goal_target,
        media_share_enabled: form.media_share_enabled,
        media_share_types: Some(serde_json::to_value(form.media_share_types)?),
    })
    .await?;
    inertia::flash("status", "Pengaturan overlay disimpan.")?;
    Ok(Redirect::to("/obs-overlay"))
}

pub async fn regenerate(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let mut overlay = ObsOverlay::query()
        .filter(ObsOverlay::user_id.eq(user.id))
        .first()
        .await?
        .or_abort(404)?;
    update!(overlay {
        token: laravel::str::uuid().to_string().replace('-', "")
    })
    .await?;
    inertia::flash("status", "URL browser source baru sudah dibuat.")?;
    Ok(Redirect::to("/obs-overlay"))
}

pub async fn test_alert(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<TestAlertForm>,
) -> laravel::Result<Json<Value>> {
    let alert = json!({
        "id": format!("test-{}", laravel::str::uuid().to_string().replace('-', "")),
        "donor_name": form.donor_name.filter(|name| !name.trim().is_empty()).unwrap_or_else(|| "Sultan Penonton".to_owned()),
        "amount": form.amount.unwrap_or(50_000),
        "formatted_amount": format_rupiah(i64::from(form.amount.unwrap_or(50_000))),
        "message": form.message.filter(|message| !message.trim().is_empty()).unwrap_or_else(|| "Semangat live streamnya! Ini test alert.".to_owned()),
        "media_type": Value::Null,
        "media_url": Value::Null,
        "media_start_seconds": Value::Null,
        "media_duration_seconds": Value::Null,
        "is_priority": false,
    });
    cache::put(&format!("obs_test_alert_{}", user.id), alert.clone(), 2.minutes()).await?;
    Ok(Json(
        json!({ "success": true, "message": "Test alert terkirim.", "alert": alert }),
    ))
}

pub async fn show(Params(token): Params<String>) -> laravel::Result<Page> {
    let overlay = ObsOverlay::query()
        .filter(ObsOverlay::token.eq(token))
        .first()
        .await?
        .or_abort(404)?;
    let user = User::find(overlay.user_id).await?.or_abort(404)?;
    let slug = user.name.to_ascii_lowercase();
    let base_url = laravel::config().app.url.trim_end_matches('/').to_owned();
    let links = if overlay.show_links {
        Link::query()
            .filter(Link::user_id.eq(user.id))
            .order_by(Link::created_at.desc())
            .limit(4)
            .get()
            .await?
            .into_iter()
            .map(|link| PublicLink {
                id: link.id,
                title: link.title,
                url: link.url,
                slug: link.slug,
            })
            .collect::<Vec<_>>()
    } else {
        Vec::new()
    };
    let creator = PublicCreator {
        name: user.name,
        bio: user.creator,
        profile_url: format!("{base_url}/{slug}"),
        tip_url: format!("{base_url}/tip/{slug}"),
        short_url: format!("{base_url}/{slug}"),
    };
    Ok(inertia::render(
        "Obs/Render",
        props! { overlay => PublicOverlay::from(overlay.clone()), creator, links },
    ))
}

pub async fn data(Params(token): Params<String>) -> laravel::Result<Json<Value>> {
    let overlay = ObsOverlay::query()
        .filter(ObsOverlay::token.eq(token))
        .first()
        .await?
        .or_abort(404)?;
    let test_alert: Option<Value> = cache::get(&format!("obs_test_alert_{}", overlay.user_id)).await?;
    let alert = if let Some(alert) = test_alert {
        Some(alert)
    } else {
        Tip::query()
            .filter(Tip::user_id.eq(overlay.user_id) & Tip::status.eq("settlement") & Tip::shown_on_overlay.eq(false))
            .order_by(Tip::is_priority.desc())
            .order_by(Tip::created_at)
            .get()
            .await?
            .into_iter()
            .find(|tip| !tip.order_id.starts_with("TEST-"))
            .map(|tip| {
                let media_url = tip.media_url.map(|url| {
                    if url.starts_with("media-share/") {
                        format!("/tip/media/{}", tip.order_id)
                    } else {
                        url
                    }
                });
                PublicAlert {
                    id: tip.id.to_string(),
                    donor_name: tip.donor_name,
                    amount: tip.amount,
                    formatted_amount: format_rupiah(i64::from(tip.amount)),
                    message: tip.message,
                    media_type: tip.media_type,
                    media_url,
                    media_start_seconds: tip.media_start_seconds,
                    media_duration_seconds: tip.media_duration_seconds,
                    is_priority: tip.is_priority,
                }
            })
            .map(|alert| serde_json::to_value(alert))
            .transpose()?
    };
    let user = User::find(overlay.user_id).await?.or_abort(404)?;
    let slug = user.name.to_ascii_lowercase();
    let base_url = laravel::config().app.url.trim_end_matches('/').to_owned();
    let links = if overlay.show_links {
        Link::query()
            .filter(Link::user_id.eq(user.id))
            .order_by(Link::created_at.desc())
            .limit(4)
            .get()
            .await?
            .into_iter()
            .map(|link| PublicLink {
                id: link.id,
                title: link.title,
                url: link.url,
                slug: link.slug,
            })
            .collect::<Vec<_>>()
    } else {
        Vec::new()
    };
    Ok(Json(json!({
        "overlay": PublicOverlay::from(overlay),
        "creator": {
            "name": user.name,
            "bio": user.creator,
            "profile_url": format!("{base_url}/{slug}"),
            "tip_url": format!("{base_url}/tip/{slug}"),
            "short_url": format!("{base_url}/{slug}"),
        },
        "links": links,
        "alert": alert,
    })))
}

pub async fn mark_shown(Params((token, id)): Params<(String, String)>) -> laravel::Result<Json<Value>> {
    let overlay = ObsOverlay::query()
        .filter(ObsOverlay::token.eq(token))
        .first()
        .await?
        .or_abort(404)?;
    if id.starts_with("test-") {
        cache::forget(&format!("obs_test_alert_{}", overlay.user_id)).await?;
        return Ok(Json(json!({ "success": true })));
    }
    let id = id.parse::<i64>().map_err(|_| laravel::abort(404))?;
    let mut tip = Tip::query()
        .filter(Tip::id.eq(id) & Tip::user_id.eq(overlay.user_id))
        .first()
        .await?
        .or_abort(404)?;
    update!(tip {
        shown_on_overlay: true,
        shown_at: Some(laravel::now())
    })
    .await?;
    Ok(Json(json!({ "success": true })))
}
