use laravel::mail;
use laravel::model::create;
use laravel::prelude::*;

use crate::mail::SupportRequestMail;
use crate::models::HelpRequest as HelpRequestRecord;

#[laravel::input]
#[validate(anyone)]
pub struct HelpRequest {
    #[validate(required, max_length(100))]
    pub name: String,
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[validate(required, max_length(5000))]
    pub message: String,
}

pub async fn send(Valid(form): Valid<HelpRequest>) -> laravel::Result<Redirect> {
    let name = form.name.trim().to_owned();
    let email = form.email.trim().to_owned();
    let message = form.message.trim().to_owned();

    create!(HelpRequestRecord {
        name: name.clone(),
        email: email.clone(),
        message: message.clone(),
    })
    .await?;

    if let Err(error) = mail::to("support@petcah.com")
        .send(SupportRequestMail { name, email, message })
        .await
    {
        tracing::error!(%error, "Failed to notify Petcah support about a saved help request");
    }

    Ok(Redirect::back().with(
        "status",
        "Pesan bantuan berhasil dikirim. Kami akan segera menghubungi Anda.",
    ))
}
