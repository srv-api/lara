use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::config::services::{Google, Turnstile};
use crate::models::{User, UserKyc};

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let kyc_approved = if let Some(ref u) = user {
            UserKyc::query()
                .filter(UserKyc::user_id.eq(u.id.clone()) & UserKyc::status.eq("approved"))
                .first()
                .await?
                .is_some()
        } else {
            false
        };

        let session = request.session().ok().cloned();
        let locale_session = session.clone();
        let status = session.as_ref().and_then(|s| s.get::<String>("status"));
        let error = session.as_ref().and_then(|s| s.get::<String>("error"));
        let csrf_token = session.as_ref().and_then(|s| s.get::<String>("_token"));

        let cfg = laravel::config();
        let google_cfg = cfg.section::<Google>();
        let turnstile_cfg = cfg.section::<Turnstile>();
        let turnstile_site_key = turnstile_cfg.site_key.clone().filter(|s| !s.trim().is_empty());
        let turnstile_enabled =
            turnstile_site_key.is_some() && turnstile_cfg.secret_key.as_ref().is_some_and(|s| !s.trim().is_empty());
        let app_url = cfg.app.url.trim_end_matches('/').to_owned();

        Ok(props! {
            name => cfg.app.name.clone(),
            app_url => app_url,
            locale => inertia::lazy(async move || {
                Ok::<_, laravel::Error>(
                    locale_session
                        .as_ref()
                        .and_then(|s| s.get::<String>("locale"))
                        .filter(|l| matches!(l.as_str(), "en" | "id" | "ms" | "th" | "ja" | "ko"))
                        .unwrap_or_else(|| "id".to_owned()),
                )
            }),
            status => status,
            error => error,
            csrf_token => csrf_token,
            google_client_id => google_cfg.client_id.clone(),
            turnstile => json!({
                "enabled": turnstile_enabled,
                "site_key": turnstile_site_key,
            }),
            auth => json!({
                "user": user,
                "kyc_approved": kyc_approved,
                "creator_slug": user.as_ref().map(User::creator_slug),
            }),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
