use laravel::mail::{self, Mailable};
use serde::Serialize;

use crate::models::{Event, EventRegistration};
use crate::services::midtrans::format_rupiah;

pub async fn send_non_blocking<M>(recipient: String, mailable: M)
where
    M: Mailable + Send + 'static,
{
    if laravel::config().app.env == laravel::config::app::Environment::Testing {
        let _ = mail::to(&recipient).send(mailable).await;
    } else {
        laravel::task::spawn(async move {
            let _ = mail::to(&recipient).send(mailable).await;
        });
    }
}

#[derive(Serialize, Mailable)]
#[mail(subject = "Kode verifikasi email Petcah", view = "mail.email-verification-code")]
pub struct EmailVerificationCodeMail {
    pub name: String,
    pub code: String,
    pub expires_minutes: i64,
}

#[derive(Serialize, Mailable)]
#[mail(subject = "Permintaan Bantuan Petcah [{ticket_code}] - {subject}", view = "mail.support-request")]
pub struct SupportRequestMail {
    pub ticket_code: String,
    pub subject: String,
    pub name: String,
    #[mail(reply_to)]
    pub email: String,
    pub message: String,
}

#[derive(Serialize, Mailable)]
#[mail(subject = "Balasan Tiket Bantuan [{ticket_code}] - {subject}", view = "mail.support-ticket-reply")]
pub struct SupportTicketReplyMail {
    pub ticket_code: String,
    pub subject: String,
    pub sender_name: String,
    pub sender_role: String,
    pub message: String,
    pub ticket_url: String,
}

#[derive(Serialize, Mailable)]
#[mail(
    subject = "Selesaikan Pembayaran Tiket - {event_title} ({order_id})",
    view = "mail.event-payment-link"
)]
pub struct EventPaymentLinkMail {
    pub attendee_name: String,
    pub event_title: String,
    pub event_date: String,
    pub event_location: String,
    pub zone_name: String,
    pub quantity: i32,
    pub order_id: String,
    pub total_formatted: String,
    pub payment_url: String,
    pub expires_hours: i64,
}

impl EventPaymentLinkMail {
    pub fn from_models(event: &Event, reg: &EventRegistration, payment_url: String) -> Self {
        let total = reg
            .payable_amount
            .to_string()
            .parse::<f64>()
            .unwrap_or_default()
            .round() as i64;
        let loc = event
            .venue_name
            .as_deref()
            .filter(|v| !v.trim().is_empty())
            .or(event.location.as_deref())
            .unwrap_or("Online Event")
            .to_owned();
        Self {
            attendee_name: reg.name.clone(),
            event_title: event.title.clone(),
            event_date: event.starts_at.to_string(),
            event_location: loc,
            zone_name: reg.zone_name.clone().unwrap_or_else(|| "Reguler".to_owned()),
            quantity: reg.quantity,
            order_id: reg.order_id.clone().unwrap_or_default(),
            total_formatted: format_rupiah(total),
            payment_url,
            expires_hours: 24,
        }
    }
}

#[derive(Serialize, Mailable)]
#[mail(
    subject = "E-Ticket Anda: {event_title} [{ticket_code}]",
    view = "mail.event-ticket-confirmed"
)]
pub struct EventTicketConfirmedMail {
    pub attendee_name: String,
    pub event_title: String,
    pub event_date: String,
    pub event_location: String,
    pub ticket_code: String,
    pub zone_name: String,
    pub seat_list: String,
    pub bib_list: String,
    pub quantity: i32,
    pub total_formatted: String,
    pub event_url: String,
}

impl EventTicketConfirmedMail {
    pub fn from_models(event: &Event, reg: &EventRegistration) -> Self {
        let total = reg.total_amount.to_string().parse::<f64>().unwrap_or_default().round() as i64;
        let seats = reg
            .seat_numbers
            .as_deref()
            .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
            .filter(|list| !list.is_empty())
            .map(|list| list.join(", "))
            .unwrap_or_else(|| "-".to_owned());
        let bibs = reg
            .bib_numbers
            .as_deref()
            .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
            .filter(|list| !list.is_empty())
            .map(|list| list.join(", "))
            .unwrap_or_default();
        let loc = event
            .venue_name
            .as_deref()
            .filter(|v| !v.trim().is_empty())
            .or(event.location.as_deref())
            .unwrap_or("Online Event")
            .to_owned();
        let ticket_codes_list = reg
            .ticket_codes
            .as_deref()
            .and_then(|raw| serde_json::from_str::<Vec<String>>(raw).ok())
            .filter(|list| !list.is_empty());
        let ticket_code = ticket_codes_list
            .map(|list| list.join(", "))
            .unwrap_or_else(|| reg.ticket_code.clone());
        let app_url = laravel::config().app.url.trim_end_matches('/').to_owned();
        Self {
            attendee_name: reg.name.clone(),
            event_title: event.title.clone(),
            event_date: event.starts_at.to_string(),
            event_location: loc,
            ticket_code,
            zone_name: reg.zone_name.clone().unwrap_or_else(|| "Reguler".to_owned()),
            seat_list: seats,
            bib_list: bibs,
            quantity: reg.quantity,
            total_formatted: format_rupiah(total),
            event_url: format!("{app_url}/events/{}", event.slug),
        }
    }
}

#[derive(Serialize, Mailable)]
#[mail(
    subject = "Undangan mengelola event: {event_title}",
    view = "mail.event-team-invitation"
)]
pub struct EventTeamInvitationMail {
    pub event_title: String,
    pub role_name: String,
    pub inviter_name: String,
    pub expires_at: String,
    pub invitation_url: String,
}
