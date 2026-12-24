use laravel::inertia::{self, Page, props};
use laravel::mail;
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::mail::EventPaymentLinkMail;
use crate::models::{Event, EventRegistration};
use crate::services::midtrans::{
    client_key, confirm_paid_registration, fail_pending_registration, fetch_transaction_status, is_failed_payload,
    is_settlement_payload, snap_js_url, verify_webhook_signature,
};

pub async fn webhook(Json(payload): Json<Value>) -> laravel::Result<Json<Value>> {
    let order_id = payload["order_id"].as_str().unwrap_or_default().to_owned();
    let status_code = payload["status_code"].as_str().unwrap_or_default().to_owned();
    let gross_amount = payload["gross_amount"].as_str().unwrap_or_default().to_owned();
    let signature = payload["signature_key"].as_str().unwrap_or_default();

    if !verify_webhook_signature(&order_id, &status_code, &gross_amount, signature) {
        return Err(laravel::abort(403));
    }

    if let Some(registration) = EventRegistration::query()
        .filter(EventRegistration::order_id.eq(order_id))
        .first()
        .await?
    {
        let expected_amount = registration
            .payable_amount
            .to_string()
            .parse::<f64>()
            .unwrap_or_default();
        if is_settlement_payload(&payload, expected_amount) {
            let _ = confirm_paid_registration(&registration.id, Some(payload)).await?;
        } else if let Some(failed) = is_failed_payload(&payload) {
            let _ = fail_pending_registration(&registration.id, failed, payload).await?;
        }
    }

    Ok(Json(json!({ "status": "ok" })))
}

pub async fn show(Params((slug, order_id)): Params<(String, String)>, request: Request) -> laravel::Result<Page> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let registration = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()) & EventRegistration::order_id.eq(order_id))
        .first()
        .await?
        .or_abort(404)?;

    let signed_order_id = registration.order_id.as_deref().unwrap_or_default();
    let status_url = laravel::url::temporary_signed_route(status, 24.hours(), (&event.slug, signed_order_id))?;
    let qr_url = laravel::url::temporary_signed_route(download_qr, 24.hours(), (&event.slug, signed_order_id))?;

    Ok(inertia::render(
        "Events/Payment",
        props! {
            event,
            registration,
            client_key => client_key(),
            snap_js_url => snap_js_url(),
            status_url,
            qr_url,
        },
    ))
}

pub async fn status(
    Params((slug, order_id)): Params<(String, String)>,
    request: Request,
) -> laravel::Result<Json<Value>> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let mut registration = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()) & EventRegistration::order_id.eq(order_id.clone()))
        .first()
        .await?
        .or_abort(404)?;

    if registration.payment_status == "pending" {
        if let Some(payload) = fetch_transaction_status(&order_id).await? {
            let expected_amount = registration
                .payable_amount
                .to_string()
                .parse::<f64>()
                .unwrap_or_default();
            if is_settlement_payload(&payload, expected_amount) {
                registration = confirm_paid_registration(&registration.id, Some(payload)).await?;
            } else if let Some(failed) = is_failed_payload(&payload) {
                registration = fail_pending_registration(&registration.id, failed, payload).await?;
            }
        }
    }

    let is_paid = registration.payment_status == "paid" || registration.status == "confirmed";
    if is_paid {
        if let Ok(session) = request.session() {
            session.forget(&format!("pending_event_order_{}", event.id));
        }
    }

    Ok(Json(json!({
        "success": true,
        "order_id": registration.order_id,
        "status": registration.status,
        "payment_status": registration.payment_status,
        "is_paid": is_paid,
        "ticket_code": if is_paid { Some(registration.ticket_code) } else { None },
        "ticket_codes": if is_paid { registration.ticket_codes } else { None },
        "seat_numbers": registration.seat_numbers,
        "bib_numbers": registration.bib_numbers,
        "zone_name": registration.zone_name,
        "quantity": registration.quantity,
        "total_amount": registration.total_amount.to_string(),
        "service_fee": registration.service_fee.to_string(),
        "payable_amount": registration.payable_amount.to_string(),
        "redirect_url": format!("/events/{}/{}", event.public_code, event.slug),
    })))
}

#[laravel::input]
#[validate(anyone)]
pub struct ResendPayment {
    #[transform(lowercase)]
    #[validate(required, email)]
    pub email: String,
}

pub async fn resend(
    Params((slug, order_id)): Params<(String, String)>,
    session: Session,
    Valid(form): Valid<ResendPayment>,
) -> laravel::Result<Redirect> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let registration = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()) & EventRegistration::order_id.eq(order_id.clone()))
        .first()
        .await?
        .or_abort(404)?;

    let session_match = session
        .get::<String>(&format!("pending_event_order_{}", event.id))
        .is_some_and(|pending| pending == order_id);
    let email_match = registration.email.to_ascii_lowercase() == form.email;

    if (!session_match && !email_match) || registration.payment_status != "pending" {
        return Err(laravel::abort(403));
    }

    let signed_url = laravel::url::temporary_signed_route(show, 24.hours(), (&event.slug, &order_id))?;
    let _ = mail::to(&registration.email)
        .send(EventPaymentLinkMail::from_models(&event, &registration, signed_url))
        .await;

    inertia::flash(
        "status",
        "Tautan pembayaran telah dikirim ulang ke email Anda. Silakan periksa inbox atau folder spam.",
    )?;
    Ok(Redirect::to(format!("/events/{}/{}", event.public_code, event.slug)))
}

pub async fn download_qr(
    Params((slug, order_id)): Params<(String, String)>,
    request: Request,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let registration = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()) & EventRegistration::order_id.eq(order_id))
        .first()
        .await?
        .or_abort(404)?;
    let qr_url = registration.qr_url.or(registration.snap_redirect_url).or_abort(404)?;
    Ok(Redirect::to(qr_url))
}
