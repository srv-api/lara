use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::{Value, json};

use crate::http::handlers::auth::is_valid_username;
use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct ProfileForm {
    #[transform(lowercase)]
    #[validate(required, min_length(3), max_length(50))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[validate(max_length(20))]
    pub whatsapp: Option<String>,
}

pub async fn show(Authenticated(user): Authenticated<User>) -> Json<Value> {
    Json(json!({"success":true,"data":{"id":user.id,"name":user.name,"email":user.email,"whatsapp":user.whatsapp}}))
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<ProfileForm>,
) -> laravel::Result<Json<Value>> {
    if !is_valid_username(&form.name) {
        invalid!(name => "Username may only contain lowercase letters and numbers (3-50 chars) and cannot use reserved words.");
    }
    if form.name != user.name
        && User::query()
            .filter(User::name.eq(form.name.clone()) & User::id.ne(user.id.clone()))
            .first()
            .await?
            .is_some()
    {
        invalid!(name => "Username is already taken.");
    }
    if form.email != user.email
        && User::query()
            .filter(User::email.eq(form.email.clone()) & User::id.ne(user.id.clone()))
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
        whatsapp: form.whatsapp
    })
    .await?;
    if changed_email {
        update!(user {
            email_verified_at: None::<laravel::time::Timestamp>
        })
        .await?;
    }
    Ok(Json(
        json!({"success":true,"data":{"id":user.id,"name":user.name,"email":user.email,"whatsapp":user.whatsapp}}),
    ))
}
