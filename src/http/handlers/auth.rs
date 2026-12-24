use laravel::auth::{Auth, Authenticated, MustVerifyEmail};
use laravel::hash::Password;
use laravel::http::client;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::ValidRequest;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

use crate::config::services::Turnstile;
use crate::models::{PersonalAccessToken, User};

const RESERVED_USERNAMES: &[&str] = &[
    "about",
    "admin",
    "api",
    "auth",
    "blog",
    "careers",
    "changelog",
    "community",
    "contact",
    "dashboard",
    "docs",
    "email",
    "en",
    "event",
    "events",
    "forgot",
    "help",
    "id",
    "integrations",
    "kyc",
    "language",
    "links",
    "login",
    "logout",
    "midtrans",
    "password",
    "pricing",
    "privacy",
    "register",
    "reset",
    "robots",
    "settings",
    "shop",
    "sitemap",
    "status",
    "superadmin",
    "support",
    "templates",
    "terms",
    "transactions",
    "up",
    "verify",
];

pub(crate) fn is_valid_username(name: &str) -> bool {
    (3..=50).contains(&name.len())
        && name
            .chars()
            .all(|character| character.is_ascii_lowercase() || character.is_ascii_digit())
        && !RESERVED_USERNAMES.contains(&name)
}

pub(crate) fn generate_referral_code() -> String {
    let raw = laravel::str::uuid().to_string().replace('-', "").to_ascii_uppercase();
    raw.chars().take(8).collect()
}

pub(crate) async fn unique_username(preferred: &str, fallback: &str) -> laravel::Result<String> {
    let sanitize = |raw: &str| -> String {
        raw.chars()
            .filter(|ch| ch.is_ascii_alphanumeric())
            .flat_map(char::to_lowercase)
            .collect()
    };
    let mut base = sanitize(preferred);
    if base.len() < 3 {
        base = sanitize(fallback);
    }
    if base.len() < 3 {
        base = "creator".to_owned();
    }
    base = base.chars().take(44).collect();
    if is_valid_username(&base) && User::first_where(User::name.eq(base.clone())).await?.is_none() {
        return Ok(base);
    }
    for _ in 0..16 {
        let suffix = laravel::str::uuid().to_string().replace('-', "");
        let candidate = format!("{}{}", base.chars().take(44).collect::<String>(), &suffix[..5]);
        if is_valid_username(&candidate) && User::first_where(User::name.eq(candidate.clone())).await?.is_none() {
            return Ok(candidate);
        }
    }
    Ok(format!(
        "creator{}",
        &laravel::str::uuid().to_string().replace('-', "")[..8]
    ))
}

async fn verify_turnstile_if_enabled(token: Option<&str>, remote_ip: &str) -> laravel::Result<()> {
    let app_config = laravel::config();
    let cfg = app_config.section::<Turnstile>();
    let Some(_site_key) = cfg.site_key.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(());
    };
    let Some(secret_key) = cfg.secret_key.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(());
    };
    let token = token.map(str::trim).filter(|s| !s.is_empty()).unwrap_or_default();
    if token.is_empty() {
        invalid!("cf-turnstile-response" => "Verifikasi keamanan Turnstile wajib diselesaikan.");
    }
    let response = client::post("https://challenges.cloudflare.com/turnstile/v0/siteverify")
        .form(&json!({
            "secret": secret_key,
            "response": token,
            "remoteip": remote_ip,
        }))
        .await;
    let Ok(response) = response else {
        invalid!("cf-turnstile-response" => "Verifikasi keamanan gagal dihubungi. Silakan coba lagi.");
    };
    let body = response.json::<Value>().unwrap_or_default();
    if body["success"].as_bool() != Some(true) {
        invalid!("cf-turnstile-response" => "Verifikasi keamanan gagal. Silakan muat ulang dan coba lagi.");
    }
    Ok(())
}

#[laravel::input]
#[validate(anyone)]
pub struct Register {
    #[transform(lowercase)]
    #[validate(required, min_length(3), max_length(50), unique(User::name))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255), unique(User::email))]
    pub email: String,
    #[validate(required, min_length(8))]
    pub password: Password,
}

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    pub email: String,
    #[validate(required)]
    pub password: Password,
    #[serde(rename = "cf-turnstile-response")]
    pub cf_turnstile_response: Option<String>,
}

#[laravel::query]
pub struct RegistrationQuery {
    #[default]
    pub name: String,
}

#[laravel::query]
pub struct UsernameQuery {
    #[default]
    pub name: String,
}

#[laravel::query]
pub struct EmailQuery {
    #[default]
    pub email: String,
}

fn is_valid_email(email: &str) -> bool {
    if email.len() > 255 || email.contains(char::is_whitespace) {
        return false;
    }
    let Some((local, domain)) = email.split_once('@') else {
        return false;
    };
    if local.is_empty()
        || domain.is_empty()
        || domain.contains('@')
        || local.starts_with('.')
        || local.ends_with('.')
        || local.contains("..")
        || domain.starts_with('.')
        || domain.ends_with('.')
        || domain.contains("..")
    {
        return false;
    }
    let Some((_, tld)) = domain.rsplit_once('.') else {
        return false;
    };
    tld.len() >= 2
        && domain
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-'))
}

async fn email_domain_has_mx(email: &str) -> laravel::Result<bool> {
    let Some((_, domain)) = email.rsplit_once('@') else {
        return Ok(false);
    };
    let response = client::get("https://dns.google/resolve")
        .query([("name", domain), ("type", "MX")])
        .timeout(5.seconds())
        .await?;
    if !response.successful() {
        return Err(laravel::abort(503));
    }
    let answer = response.json::<Value>()?;
    let status = answer["Status"].as_i64().ok_or_else(|| laravel::abort(503))?;
    if status != 0 && status != 3 {
        return Err(laravel::abort(503));
    }
    let has_mx = status == 0
        && answer["Answer"].as_array().is_some_and(|records| {
            records.iter().any(|record| {
                record["type"].as_i64() == Some(15)
                    && record["data"]
                        .as_str()
                        .and_then(|data| data.split_whitespace().nth(1))
                        .is_some_and(|exchange| exchange != ".")
            })
        });
    Ok(has_mx)
}

#[laravel::input]
#[validate(anyone)]
pub struct WebRegister {
    #[transform(lowercase)]
    #[validate(required, min_length(3), max_length(50), unique(User::name))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255), unique(User::email))]
    pub email: String,
    #[validate(required, password)]
    pub password: Password,
    #[serde(rename = "cf-turnstile-response")]
    pub cf_turnstile_response: Option<String>,
}

#[derive(Serialize)]
pub struct PublicUser {
    id: String,
    name: String,
    email: String,
    avatar: Option<String>,
}

pub async fn register(Valid(input): Valid<Register>) -> laravel::Result<Json<Value>> {
    if !is_valid_username(&input.name) {
        invalid!(name => "Username hanya boleh berisi huruf kecil dan angka (3-50 karakter) dan tidak memakai nama tercadang.");
    }
    if !is_valid_email(&input.email) {
        invalid!(email => "Format email tidak valid.");
    }
    if !email_domain_has_mx(&input.email).await? {
        invalid!(email => "Domain email tidak memiliki DNS MX record.");
    }
    let user = create!(User {
        id: crate::support::ids::next_id("users").await?,
        name: input.name,
        email: input.email,
        password: input.password,
        role: "owner",
        referral_code: Some(generate_referral_code()),
    })
    .await?;
    crate::http::handlers::account_access::send_email_verification_code(&user).await?;
    issue_token(user).await
}

pub async fn login(input: ValidRequest<Login>) -> laravel::Result<Json<Value>> {
    let ip = input.request().ip().to_string();
    verify_turnstile_if_enabled(input.cf_turnstile_response.as_deref(), &ip).await?;

    let limit = Limit::per_minute(5);
    let key = format!("login:{}|{}", input.email, ip);
    rate_limit::check(&key, limit).await??;

    let user = match User::first_where(User::email.eq(input.email.clone())).await? {
        Some(user) if laravel::hash::check(&input.password, &user.password).await => user,
        _ => {
            rate_limit::hit(&key, limit).await?;
            return Err(laravel::abort(401));
        }
    };
    rate_limit::clear(&key).await?;
    issue_token(user).await
}

pub async fn me(Authenticated(user): Authenticated<User>) -> Json<PublicUser> {
    Json(public_user(user))
}

pub async fn logout(Authenticated(user): Authenticated<User>, request: Request) -> laravel::Result<Json<Value>> {
    let Some(token) = request.bearer_token() else {
        return Err(laravel::abort(401));
    };
    let Some((id, _)) = token.split_once('|') else {
        return Err(laravel::abort(401));
    };
    if id.is_empty() {
        return Err(laravel::abort(401));
    }
    let Some(token_record) = PersonalAccessToken::find(id).await? else {
        return Err(laravel::abort(401));
    };

    if token_record.tokenable_id != user.id {
        return Err(laravel::abort(403));
    }

    token_record.delete().await?;
    Ok(Json(json!({ "success": true, "message": "Logged out successfully." })))
}

pub(crate) async fn issue_token(user: User) -> laravel::Result<Json<Value>> {
    let plain = laravel::str::uuid().to_string();
    let digest = hex::encode(Sha256::digest(plain.as_bytes()));
    let token = create!(PersonalAccessToken {
        id: crate::support::ids::next_id("personal_access_tokens").await?,
        tokenable_type: "App\\Models\\User",
        tokenable_id: user.id.clone(),
        name: "api",
        token: digest,
        abilities: Some("[\"*\"]".to_owned()),
    })
    .await?;

    Ok(Json(json!({
        "success": true,
        "token": format!("{}|{}", token.id, plain),
        "token_type": "Bearer",
        "user": public_user(user),
    })))
}

fn public_user(user: User) -> PublicUser {
    PublicUser {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
    }
}

#[laravel::auth::page(login)]
pub async fn show_login() -> Page {
    inertia::render("Auth/Login", ())
}

pub async fn show_register(Query(query): Query<RegistrationQuery>) -> Page {
    inertia::render("Auth/Register", props! { name => query.name })
}

pub async fn check_username(Query(query): Query<UsernameQuery>) -> laravel::Result<Json<Value>> {
    let username = query.name.trim().to_ascii_lowercase();
    let valid = is_valid_username(&username);
    let available = if valid {
        User::first_where(User::name.eq(username.clone())).await?.is_none()
    } else {
        false
    };
    Ok(Json(
        json!({ "success": true, "username": username, "available": available, "valid": valid }),
    ))
}

pub async fn check_email(Query(query): Query<EmailQuery>) -> laravel::Result<Json<Value>> {
    let email = query.email.trim().to_ascii_lowercase();
    let format_valid = is_valid_email(&email);
    let dns_valid = if format_valid {
        email_domain_has_mx(&email).await?
    } else {
        false
    };
    let valid = format_valid && dns_valid;
    let available = if valid {
        User::first_where(User::email.eq(email.clone())).await?.is_none()
    } else {
        false
    };
    Ok(Json(json!({
        "success": true,
        "email": email,
        "available": available,
        "valid": valid,
        "format_valid": format_valid,
        "dns_valid": dns_valid,
    })))
}

pub async fn web_login(auth: Auth<User>, session: Session, input: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let ip = input.request().ip().to_string();
    verify_turnstile_if_enabled(input.cf_turnstile_response.as_deref(), &ip).await?;

    let limit = Limit::per_minute(5);
    let key = format!("login:{}|{}", input.email, ip);
    rate_limit::check(&key, limit).await??;

    if let Err(error) = auth.attempt(&input.email, &input.password).await {
        rate_limit::hit(&key, limit).await?;
        return Err(error);
    }

    rate_limit::clear(&key).await?;
    if let Ok(Some(user)) = auth.user().await {
        remove_other_device_sessions(&user.id, &session).await?;
    }
    if let Some(token) = session.pull::<String>("event_invitation_token") {
        return Ok(Redirect::to(format!("/event-invitations/{token}")));
    }
    if let Ok(Some(user)) = auth.user().await {
        if !user.has_verified_email() {
            return Ok(Redirect::to("/email/verify"));
        }
    }
    Ok(Redirect::intended(crate::http::handlers::dashboard::index, ()))
}

pub(crate) async fn remove_other_device_sessions(user_id: &str, session: &Session) -> laravel::Result<()> {
    let settings = &laravel::config().session;
    if settings.driver != laravel::config::session::Driver::Database {
        return Ok(());
    }
    let connection = match settings.connection.as_deref() {
        Some(name) => laravel::db::connection(name)?,
        None => laravel::db::default_connection()?,
    };
    let table = settings
        .table
        .split('.')
        .map(|part| format!("\"{part}\""))
        .collect::<Vec<_>>()
        .join(".");
    let sql = laravel::db::sqlx::AssertSqlSafe(format!("DELETE FROM {table} WHERE user_id = $1 AND id <> $2"));
    connection.query(sql).bind(user_id).bind(session.id()).delete().await?;
    Ok(())
}

pub async fn web_register(auth: Auth<User>, input: ValidRequest<WebRegister>) -> laravel::Result<Redirect> {
    if !is_valid_username(&input.name) {
        invalid!(name => "Username hanya boleh berisi huruf kecil dan angka (3-50 karakter) dan bukan kata tercadang.");
    }
    if !is_valid_email(&input.email) {
        invalid!(email => "Format email tidak valid.");
    }
    if !email_domain_has_mx(&input.email).await? {
        invalid!(email => "Domain email tidak memiliki DNS MX record.");
    }
    let ip = input.request().ip().to_string();
    verify_turnstile_if_enabled(input.cf_turnstile_response.as_deref(), &ip).await?;

    let user = create!(User {
        id: crate::support::ids::next_id("users").await?,
        name: input.name.clone(),
        email: input.email.clone(),
        password: input.password.clone(),
        role: "owner",
        referral_code: Some(generate_referral_code()),
    })
    .await?;
    auth.login(&user).await?;
    crate::http::handlers::account_access::send_email_verification_code(&user).await?;
    Ok(Redirect::to("/email/verify"))
}

pub async fn web_logout(auth: Auth<User>) -> laravel::Result<Redirect> {
    auth.logout().await?;
    Ok(Redirect::to("/"))
}
