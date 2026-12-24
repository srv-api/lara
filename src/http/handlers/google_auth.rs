use laravel::config::Section;
use laravel::http::client;
use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::config::services::Google;
use crate::http::handlers::auth::{self, generate_referral_code, unique_username};
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct GoogleCredential {
    #[validate(required)]
    pub id_token: String,
    #[validate(max_length(100))]
    pub device_name: Option<String>,
}

pub async fn login(google: Section<Google>, Valid(form): Valid<GoogleCredential>) -> laravel::Result<Json<Value>> {
    let client_id = google
        .client_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| laravel::abort(503))?;
    let response = client::get(format!(
        "https://oauth2.googleapis.com/tokeninfo?id_token={}",
        form.id_token
    ))
    .await?;
    if !response.successful() {
        return Err(laravel::abort(401));
    }
    let profile = response.json::<Value>()?;
    let email_verified =
        profile["email_verified"].as_str() == Some("true") || profile["email_verified"].as_bool() == Some(true);
    if profile["aud"].as_str() != Some(client_id) || !email_verified {
        return Err(laravel::abort(401));
    }
    let google_id = profile["sub"].as_str().ok_or_else(|| laravel::abort(401))?;
    let email = profile["email"]
        .as_str()
        .ok_or_else(|| laravel::abort(401))?
        .to_lowercase();
    let display_name = profile["name"].as_str().unwrap_or(&email);
    let avatar = profile["picture"].as_str().map(str::to_owned);

    let user = if let Some(user) = User::first_where(User::google_id.eq(google_id.to_owned())).await? {
        user
    } else if let Some(mut user) = User::first_where(User::email.eq(email.clone())).await? {
        if user.google_id.as_deref().is_some_and(|existing| existing != google_id) {
            return Err(laravel::abort(409));
        }
        update!(user {
            google_id: google_id.to_owned(),
            avatar: user.avatar.clone().or(avatar.clone()),
            email_verified_at: user.email_verified_at.unwrap_or_else(|| laravel::now().into())
        })
        .await?;
        user
    } else {
        let fallback_name = email.split('@').next().unwrap_or("creator");
        let name = unique_username(display_name, fallback_name).await?;
        let random_password = laravel::str::uuid().to_string();
        let referral_code = generate_referral_code();
        create!(User {
            id: crate::support::ids::next_id("users").await?,
            name,
            email,
            password: random_password.as_str(),
            role: "owner",
            referral_code: Some(referral_code),
            google_id: google_id.to_owned(),
            avatar,
            email_verified_at: laravel::now(),
        })
        .await?
    };

    let Json(mut data) = auth::issue_token(user).await?;
    data["message"] = json!("Google sign-in successful.");
    data["data"] = json!({
        "user": data["user"].clone(),
        "token": data["token"].clone(),
        "token_type": "Bearer",
    });
    Ok(Json(data))
}
