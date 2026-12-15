use laravel::auth::social::{self, Provider};
use laravel::auth::{Auth, Authenticated, EmailVerification, MustVerifyEmail, Passwords};
use laravel::config::Section;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::config::services::Google;
use crate::http::handlers::auth::{generate_referral_code, unique_username};
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct ForgotPassword {
    #[validate(required, email)]
    pub email: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct ResetPassword {
    #[validate(required)]
    pub token: String,
    #[validate(required, email)]
    pub email: String,
    #[validate(required, password, confirmed)]
    pub password: Password,
    pub password_confirmation: String,
}

#[laravel::query]
pub struct ResetLink {
    #[default]
    pub email: String,
}

#[laravel::auth::page(reset_password)]
pub async fn show_reset_password(Params(token): Params<String>, Query(ResetLink { email }): Query<ResetLink>) -> Page {
    inertia::render("Auth/ResetPassword", props! { token, email })
}

pub async fn show_forgot_password() -> Page {
    inertia::render("Auth/ForgotPassword", ())
}

pub async fn send_reset_link(
    passwords: Passwords<User>,
    Valid(form): Valid<ForgotPassword>,
) -> laravel::Result<Redirect> {
    passwords.send_reset_link(&form.email).await?;
    Ok(Redirect::back().with("status", "Jika email terdaftar, tautan reset sudah dikirim."))
}

pub async fn reset_password(
    passwords: Passwords<User>,
    Valid(form): Valid<ResetPassword>,
) -> laravel::Result<Redirect> {
    passwords.reset(&form.email, &form.token, &form.password).await?;
    Ok(Redirect::to("/login").with("status", "Password berhasil diperbarui. Silakan masuk."))
}

#[laravel::input]
#[validate(anyone)]
pub struct ApiResetPassword {
    #[validate(required)]
    pub token: String,
    #[validate(required, email)]
    pub email: String,
    #[validate(required, password)]
    pub password: Password,
}

pub async fn send_reset_link_api(
    passwords: Passwords<User>,
    Valid(form): Valid<ForgotPassword>,
) -> laravel::Result<Json<Value>> {
    passwords.send_reset_link(&form.email).await?;
    Ok(Json(
        json!({ "success": true, "message": "Jika email terdaftar, tautan reset akan dikirim." }),
    ))
}

pub async fn reset_password_api(
    passwords: Passwords<User>,
    Valid(form): Valid<ApiResetPassword>,
) -> laravel::Result<Json<Value>> {
    passwords.reset(&form.email, &form.token, &form.password).await?;
    Ok(Json(
        json!({ "success": true, "message": "Password berhasil diperbarui." }),
    ))
}

#[laravel::input]
#[validate(anyone)]
pub struct ResendVerification {
    #[validate(required, email)]
    pub email: String,
}

pub async fn resend_verification_api(
    verification: EmailVerification<User>,
    Valid(form): Valid<ResendVerification>,
) -> laravel::Result<Json<Value>> {
    if let Some(user) = User::first_where(User::email.eq(form.email)).await? {
        if !user.has_verified_email() {
            verification.send_link(&user).await?;
        }
    }
    Ok(Json(
        json!({ "success": true, "message": "Jika akun belum diverifikasi, tautan akan dikirim ke email terdaftar." }),
    ))
}

#[laravel::auth::page(verification_notice)]
pub async fn verification_notice(Authenticated(user): Authenticated<User>) -> Response {
    if user.has_verified_email() {
        return Redirect::intended(crate::http::handlers::dashboard::index, ()).into_response();
    }

    inertia::render("Auth/VerifyEmail", props! { email => user.email }).into_response()
}

pub async fn resend_verification(
    Authenticated(user): Authenticated<User>,
    verification: EmailVerification<User>,
) -> laravel::Result<Redirect> {
    if user.has_verified_email() {
        return Ok(Redirect::to("/dashboard"));
    }

    verification.send_link(&user).await?;
    Ok(Redirect::back().with("status", "Tautan verifikasi baru sudah dikirim."))
}

#[laravel::auth::page(verify_email)]
pub async fn verify_email(verification: EmailVerification<User>) -> laravel::Result<Redirect> {
    verification.verify().await?;
    Ok(Redirect::intended(crate::http::handlers::dashboard::index, ()).with("status", "Email berhasil diverifikasi."))
}

pub async fn social_redirect(Params(provider): Params<Provider>) -> laravel::Result<Redirect> {
    social::redirect(provider)
}

pub async fn google_redirect(google: Section<Google>) -> laravel::Result<Redirect> {
    let configured = google
        .client_id
        .as_deref()
        .is_some_and(|value| !value.trim().is_empty())
        && google
            .client_secret
            .as_deref()
            .is_some_and(|value| !value.trim().is_empty());
    if !configured {
        return Ok(Redirect::to("/login").with(
            "error",
            "Google Sign-In belum dikonfigurasi. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di .env.",
        ));
    }

    social::redirect(Provider::GOOGLE)
}

pub async fn social_callback(
    Params(provider): Params<Provider>,
    auth: Auth<User>,
    session: Session,
) -> laravel::Result<Redirect> {
    let profile = match social::user(provider).await {
        Ok(profile) => profile,
        Err(social::Error::Denied) => {
            return Ok(Redirect::to("/login").with("status", "Login Google dibatalkan."));
        }
        Err(error) => return Err(error.into()),
    };

    let user = if let Some(user) = User::first_where(User::google_id.eq(&profile.id)).await? {
        user
    } else {
        let Some(email) = profile.verified_email() else {
            return Ok(Redirect::to("/login").with("status", "Google tidak mengonfirmasi alamat email."));
        };

        if let Some(mut user) = User::first_where(User::email.eq(email)).await? {
            if user.google_id.as_deref().is_some_and(|existing| existing != profile.id) {
                return Ok(Redirect::to("/login").with("error", "Email ini sudah tertaut dengan akun Google lain."));
            }
            update!(user {
                google_id: &profile.id,
                email_verified_at: user.email_verified_at.unwrap_or_else(|| laravel::now().into())
            })
            .await?;
            user
        } else {
            let fallback_name = email.split('@').next().unwrap_or("creator");
            let preferred = profile.name.as_deref().unwrap_or(fallback_name);
            let name = unique_username(preferred, fallback_name).await?;
            let generated_password = laravel::str::uuid().to_string();
            let referral_code = generate_referral_code();
            create!(User {
                name,
                email,
                password: generated_password.as_str(),
                role: "owner",
                referral_code: Some(referral_code),
                google_id: &profile.id,
                avatar: profile.avatar.as_deref(),
                email_verified_at: laravel::now(),
            })
            .await?
        }
    };

    auth.login(&user).remember(true).await?;
    crate::http::handlers::auth::remove_other_device_sessions(user.id, &session).await?;
    Ok(Redirect::to("/dashboard"))
}
