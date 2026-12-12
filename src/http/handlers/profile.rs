use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct ProfileForm {
    #[validate(required, max_length(255))]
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
    if form.email != user.email
        && User::query()
            .filter(User::email.eq(form.email.clone()))
            .first()
            .await?
            .is_some()
    {
        return Err(laravel::abort(422));
    }
    update!(user {
        name: form.name,
        email: form.email,
        whatsapp: form.whatsapp
    })
    .await?;
    Ok(Json(
        json!({"success":true,"data":{"id":user.id,"name":user.name,"email":user.email,"whatsapp":user.whatsapp}}),
    ))
}
