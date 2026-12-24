use laravel::auth::social::{self, Provider};
use laravel::auth::{Auth, Authenticated, MustVerifyEmail, Passwords};
use laravel::config::Section;
use laravel::db;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::mail;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

use crate::config::services::Google;
use crate::http::handlers::auth::{generate_referral_code, unique_username};
use crate::mail::EmailVerificationCodeMail;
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

async fn throttle_password_reset_email(email: &str) -> laravel::Result<()> {
    let normalized_email = email.trim().to_ascii_lowercase();
    let digest = hex::encode(Sha256::digest(normalized_email.as_bytes()));
    let key = format!("password_reset_email:{digest}");
    let limit = Limit::per_minute(1);
    rate_limit::check(&key, limit).await??;
    rate_limit::hit(&key, limit).await?;
    Ok(())
}

pub async fn send_reset_link(
    passwords: Passwords<User>,
    Valid(form): Valid<ForgotPassword>,
) -> laravel::Result<Redirect> {
    throttle_password_reset_email(&form.email).await?;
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
    throttle_password_reset_email(&form.email).await?;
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

#[laravel::input]
#[validate(authenticated)]
pub struct VerifyEmailCode {
    #[validate(required, min_length(4), max_length(4))]
    pub code: String,
}

pub async fn resend_verification_api(Valid(form): Valid<ResendVerification>) -> laravel::Result<Json<Value>> {
    if let Some(user) = User::first_where(User::email.eq(form.email)).await? {
        if !user.has_verified_email() {
            send_email_verification_code(&user).await?;
        }
    }
    Ok(Json(
        json!({ "success": true, "message": "Jika akun belum diverifikasi, kode OTP akan dikirim ke email terdaftar." }),
    ))
}

#[laravel::auth::page(verification_notice)]
pub async fn verification_notice(Authenticated(user): Authenticated<User>) -> Response {
    if user.has_verified_email() {
        return Redirect::to("/dashboard").into_response();
    }

    inertia::render("Auth/VerifyEmail", props! { email => user.email }).into_response()
}

pub async fn resend_verification(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    if user.has_verified_email() {
        return Ok(Redirect::to("/dashboard"));
    }

    send_email_verification_code(&user).await?;
    Ok(Redirect::back().with("status", "Kode OTP baru sudah dikirim ke email Anda."))
}

pub async fn verify_email_code(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<VerifyEmailCode>,
) -> laravel::Result<Redirect> {
    if user.has_verified_email() {
        return Ok(Redirect::to("/dashboard"));
    }
    if form.code.len() != 4 || !form.code.bytes().all(|byte| byte.is_ascii_digit()) {
        invalid!(code => "Masukkan kode OTP 4 digit.");
    }

    let valid = verify_email_code_for_user(&user.id, &form.code).await?;
    if !valid {
        inertia::flash(
            "error",
            "Kode OTP tidak valid atau sudah kedaluwarsa. Periksa email atau kirim kode baru.",
        )?;
        return Ok(Redirect::to("/email/verify"));
    }
    Ok(Redirect::to("/dashboard").with("status", "Email berhasil diverifikasi."))
}

pub async fn verify_email_code_api(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<VerifyEmailCode>,
) -> laravel::Result<Json<Value>> {
    if form.code.len() != 4 || !form.code.bytes().all(|byte| byte.is_ascii_digit()) {
        invalid!(code => "Masukkan kode OTP 4 digit.");
    }
    let valid = verify_email_code_for_user(&user.id, &form.code).await?;
    Ok(Json(json!({
        "success": valid,
        "message": if valid { "Email berhasil diverifikasi." } else { "Kode OTP tidak valid atau sudah kedaluwarsa." },
    })))
}

#[laravel::auth::page(verify_email)]
pub async fn verify_email_link_redirect() -> Redirect {
    Redirect::to("/email/verify")
}

async fn verify_email_code_for_user(user_id: &str, code: &str) -> laravel::Result<bool> {
    let code_hash = verification_code_hash(user_id, code);
    db::transaction(async |_| {
        let mut user = User::query()
            .filter(User::id.eq(user_id.to_owned()))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        if user.has_verified_email() {
            return Ok(true);
        }
        if user.email_verification_code_attempts >= 5 {
            return Ok(false);
        }
        let now = laravel::now().timestamp();
        let matches = user.email_verification_code_hash.as_deref() == Some(code_hash.as_str());
        let not_expired = user
            .email_verification_code_expires_at
            .as_ref()
            .is_some_and(|expires_at| expires_at > &now);
        if matches && not_expired {
            update!(user {
                email_verified_at: Some(now),
                email_verification_code_hash: None,
                email_verification_code_expires_at: None,
                email_verification_code_attempts: 0,
            })
            .await?;
            return Ok(true);
        }

        let attempts = user.email_verification_code_attempts.saturating_add(1);
        update!(user {
            email_verification_code_attempts: attempts
        })
        .await?;
        Ok(false)
    })
    .await
}

pub async fn send_email_verification_code(user: &User) -> laravel::Result<()> {
    if user.has_verified_email() {
        return Ok(());
    }
    let raw = laravel::str::uuid().to_string().replace('-', "");
    let random = u32::from_str_radix(&raw[..8], 16).unwrap_or_default();
    let code = format!("{:04}", random % 10_000);
    let expires_at = laravel::now().plus(10.minutes()).timestamp();
    let code_hash = verification_code_hash(&user.id, &code);
    let mut current = User::find(&user.id).await?.or_abort(404)?;
    update!(current {
        email_verification_code_hash: Some(code_hash),
        email_verification_code_expires_at: Some(expires_at),
        email_verification_code_attempts: 0,
    })
    .await?;
    mail::to(&current)
        .send(EmailVerificationCodeMail {
            name: current.name.clone(),
            code,
            expires_minutes: 10,
        })
        .await?;
    Ok(())
}

fn verification_code_hash(user_id: &str, code: &str) -> String {
    let config = laravel::config();
    let key = config.app.key.as_deref().unwrap_or_default();
    hex::encode(Sha256::digest(format!("{key}:{user_id}:{code}").as_bytes()))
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
                id: crate::support::ids::next_id("users").await?,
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
    crate::http::handlers::auth::remove_other_device_sessions(&user.id, &session).await?;
    Ok(Redirect::to("/dashboard"))
}
