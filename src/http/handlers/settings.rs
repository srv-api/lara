use laravel::auth::{Auth, Authenticated};
use laravel::hash::{self, Password};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::{Value, json};

use crate::http::handlers::auth::is_valid_username;
use crate::models::{PaymentAccount, User};

#[laravel::input]
#[validate(authenticated)]
pub struct ProfileForm {
    #[transform(lowercase)]
    #[validate(required, min_length(3), max_length(50))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[validate(max_length(255))]
    pub creator: Option<String>,
    #[validate(max_length(20))]
    pub whatsapp: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ThemeForm {
    #[validate(required, max_length(50))]
    pub theme: String,
    #[validate(required, max_length(20))]
    pub button_shape: String,
    #[validate(max_length(50))]
    pub custom_bg_color: Option<String>,
    #[validate(max_length(50))]
    pub custom_btn_color: Option<String>,
    #[validate(max_length(50))]
    pub custom_btn_text_color: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct BankForm {
    #[validate(required, max_length(100))]
    pub bank_name: String,
    #[validate(required, max_length(50))]
    pub bank_account_number: String,
    #[validate(required, max_length(255))]
    pub bank_account_name: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ChangePasswordForm {
    #[validate(required, current_password)]
    pub current_password: Password,
    #[validate(required, password, confirmed)]
    pub password: Password,
    pub password_confirmation: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ApiProfileForm {
    #[transform(lowercase)]
    #[validate(required, min_length(3), max_length(50))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[serde(rename = "Creator")]
    #[validate(max_length(255))]
    pub creator: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ApiPasswordForm {
    #[validate(required)]
    pub current_password: Password,
    #[validate(required, password, confirmed)]
    pub password: Password,
    pub password_confirmation: String,
}

async fn api_user_data(user: &User) -> laravel::Result<Value> {
    let bank = PaymentAccount::query()
        .filter(PaymentAccount::user_id.eq(user.id) & PaymentAccount::account_type.eq("bank"))
        .first()
        .await?;
    Ok(json!({
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "Creator": user.creator,
        "role": user.role,
        "initials": user.name.chars().next().map(|letter| letter.to_uppercase().to_string()).unwrap_or_default(),
        "email_verified": user.email_verified_at.is_some(),
        "email_verified_at": user.email_verified_at,
        "bank": {
            "connected": bank.is_some(),
            "account_id": bank.as_ref().map(|account| account.id),
            "bank_name": bank.as_ref().and_then(|account| account.provider.as_deref()),
            "account_number": bank.as_ref().map(|account| &account.account_identifier),
            "account_name": bank.as_ref().and_then(|account| account.account_name.as_deref()),
        },
    }))
}

pub async fn api_show(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    Ok(Json(json!({ "success": true, "data": api_user_data(&user).await? })))
}

pub async fn api_update_profile(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<ApiProfileForm>,
) -> laravel::Result<Json<Value>> {
    if !is_valid_username(&form.name) {
        invalid!(name => "Username may only contain lowercase letters and numbers (3-50 chars) and cannot use reserved words.");
    }
    if form.name != user.name
        && User::query()
            .filter(User::name.eq(form.name.clone()) & User::id.ne(user.id))
            .first()
            .await?
            .is_some()
    {
        invalid!(name => "Username is already taken.");
    }
    if form.email != user.email
        && User::query()
            .filter(User::email.eq(form.email.clone()) & User::id.ne(user.id))
            .first()
            .await?
            .is_some()
    {
        invalid!(email => "Email is already taken.");
    }
    let changed_email = form.email != user.email;
    update!(user {
        name: form.name,
        email: form.email,
        creator: form.creator
    })
    .await?;
    if changed_email {
        update!(user {
            email_verified_at: None::<laravel::time::Timestamp>
        })
        .await?;
    }
    Ok(Json(
        json!({ "success": true, "message": "Profile updated successfully.", "data": api_user_data(&user).await? }),
    ))
}

pub async fn api_update_password(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<ApiPasswordForm>,
) -> laravel::Result<Json<Value>> {
    if !hash::check(&form.current_password, &user.password).await {
        invalid!(current_password => "The current password is incorrect.");
    }
    update!(user {
        password: &form.password
    })
    .await?;
    Ok(Json(
        json!({ "success": true, "message": "Password changed successfully." }),
    ))
}

pub async fn api_connect_bank(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<BankForm>,
) -> laravel::Result<Json<Value>> {
    connect_bank_account(&user, form).await?;
    Ok(Json(
        json!({ "success": true, "message": "Bank account connected successfully.", "data": api_user_data(&user).await? }),
    ))
}

pub async fn api_disconnect_bank(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    disconnect_account(&user, "bank").await?;
    Ok(Json(
        json!({ "success": true, "message": "Bank account disconnected.", "data": api_user_data(&user).await? }),
    ))
}

async fn connect_bank_account(user: &User, form: BankForm) -> laravel::Result<()> {
    let identifier = form
        .bank_account_number
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>();
    if identifier.len() < 5 {
        invalid!(bank_account_number => "Nomor rekening minimal 5 karakter alfanumerik.");
    }
    if let Some(mut account) = PaymentAccount::query()
        .filter(PaymentAccount::user_id.eq(user.id) & PaymentAccount::account_type.eq("bank"))
        .first()
        .await?
    {
        update!(account {
            provider: Some(form.bank_name.trim().to_owned()),
            account_identifier: identifier,
            account_name: Some(form.bank_account_name.trim().to_owned()),
            is_primary: true
        })
        .await?;
    } else {
        create!(PaymentAccount {
            user_id: user.id,
            account_type: "bank",
            provider: Some(form.bank_name.trim().to_owned()),
            account_identifier: identifier,
            account_name: Some(form.bank_account_name.trim().to_owned()),
            is_primary: true
        })
        .await?;
    }
    Ok(())
}

async fn disconnect_account(user: &User, account_type: &str) -> laravel::Result<()> {
    if let Some(account) = PaymentAccount::query()
        .filter(PaymentAccount::user_id.eq(user.id) & PaymentAccount::account_type.eq(account_type))
        .first()
        .await?
    {
        account.delete().await?;
    }
    Ok(())
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let payment_accounts = PaymentAccount::query()
        .filter(PaymentAccount::user_id.eq(user.id) & PaymentAccount::account_type.eq("bank"))
        .get()
        .await?;
    Ok(inertia::render("Settings/Index", props! { user, payment_accounts }))
}

pub async fn change_password(auth: Auth<User>, Valid(form): Valid<ChangePasswordForm>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;
    inertia::flash("status", "Kata sandi berhasil diperbarui.")?;
    Ok(Redirect::back())
}

pub async fn update_profile(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<ProfileForm>,
) -> laravel::Result<Redirect> {
    if !is_valid_username(&form.name) {
        invalid!(name => "Username hanya boleh berisi huruf kecil dan angka (3-50 karakter) dan bukan kata tercadang.");
    }
    if form.name != user.name
        && User::query()
            .filter(User::name.eq(form.name.clone()) & User::id.ne(user.id))
            .first()
            .await?
            .is_some()
    {
        invalid!(name => "Username sudah digunakan.");
    }
    if form.email != user.email
        && User::query()
            .filter(User::email.eq(form.email.clone()) & User::id.ne(user.id))
            .first()
            .await?
            .is_some()
    {
        invalid!(email => "Email sudah terdaftar.");
    }
    let changed_email = form.email != user.email;
    update!(user {
        name: form.name,
        email: form.email,
        creator: form.creator,
        whatsapp: form.whatsapp
    })
    .await?;
    if changed_email {
        update!(user {
            email_verified_at: None::<laravel::time::Timestamp>
        })
        .await?;
    }
    inertia::flash("status", "Profil berhasil diperbarui.")?;
    Ok(Redirect::back())
}

pub async fn update_theme(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<ThemeForm>,
) -> laravel::Result<Redirect> {
    if !["classic", "midnight", "slate", "custom"].contains(&form.theme.as_str()) {
        invalid!(theme => "Tema tidak valid.");
    }
    if !["rounded", "pill", "square"].contains(&form.button_shape.as_str()) {
        invalid!(button_shape => "Bentuk tombol tidak valid.");
    }
    update!(user {
        theme: form.theme,
        button_shape: form.button_shape,
        custom_bg_color: form.custom_bg_color,
        custom_btn_color: form.custom_btn_color,
        custom_btn_text_color: form.custom_btn_text_color,
    })
    .await?;
    inertia::flash("status", "Tampilan profil berhasil disimpan.")?;
    Ok(Redirect::back())
}

pub async fn connect_bank(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<BankForm>,
) -> laravel::Result<Redirect> {
    connect_bank_account(&user, form).await?;
    inertia::flash("status", "Rekening bank berhasil disimpan.")?;
    Ok(Redirect::to("/settings"))
}

pub async fn disconnect_bank(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    disconnect_account(&user, "bank").await?;
    inertia::flash("status", "Rekening bank berhasil diputuskan.")?;
    Ok(Redirect::to("/settings"))
}
