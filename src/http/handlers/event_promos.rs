use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde_json::json;

use crate::http::handlers::event_access;
use crate::models::{Event, EventPromoCode, User};

#[laravel::input]
#[validate(authenticated)]
pub struct CreatePromoCodesInput {
    #[validate(required, min_length(2), max_length(100))]
    pub campaign_name: String,
    #[validate(required, max_length(20))]
    pub discount_type: String,
    #[validate(required, min_value(0.01), max_value(1000000000))]
    pub discount_value: f64,
    #[validate(required, min_value(1), max_value(100))]
    pub quantity: i32,
}

#[laravel::input]
#[validate(anyone)]
pub struct RedeemPromoInput {
    #[validate(required, min_length(2), max_length(100))]
    pub name: String,
    #[validate(required, min_length(8), max_length(30))]
    pub phone: String,
}

pub async fn index(Params(slug): Params<String>, Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let event = find_event(&slug).await?;
    event_access::authorize_event_edit(&event, &user).await?;
    let codes = EventPromoCode::query()
        .filter(EventPromoCode::event_id.eq(event.id.clone()))
        .order_by(EventPromoCode::created_at.desc())
        .get()
        .await?
        .into_iter()
        .map(|promo| {
            json!({
                "id": promo.id,
                "campaign_name": promo.campaign_name,
                "code": promo.code,
                "discount_type": promo.discount_type,
                "discount_value": promo.discount_value.to_string(),
                "attendee_name": promo.attendee_name,
                "attendee_phone": promo.attendee_phone,
                "used_at": promo.used_at.map(|date| date.to_string()),
                "created_at": promo.created_at.to_string(),
            })
        })
        .collect::<Vec<_>>();
    Ok(inertia::render("Events/Promos", props! { event, codes }))
}

pub async fn store(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<CreatePromoCodesInput>,
) -> laravel::Result<Redirect> {
    if !matches!(form.discount_type.as_str(), "percent" | "fixed") {
        invalid!(discount_type => "Pilih jenis diskon yang tersedia.");
    }
    if form.discount_type == "percent" && form.discount_value > 100.0 {
        invalid!(discount_value => "Diskon persentase maksimal 100%.");
    }
    let event = find_event(&slug).await?;
    event_access::authorize_event_edit(&event, &user).await?;
    let discount_value: Decimal = format!("{:.2}", form.discount_value)
        .parse()
        .map_err(|_| laravel::abort(422))?;
    db::transaction(async |_| {
        for _ in 0..form.quantity {
            create!(EventPromoCode {
                id: crate::support::ids::next_id("event_promo_codes").await?,
                event_id: event.id.clone(),
                campaign_name: form.campaign_name.trim().to_owned(),
                code: laravel::str::uuid().to_string(),
                discount_type: form.discount_type.clone(),
                discount_value: discount_value.clone(),
                attendee_name: None::<String>,
                attendee_phone: None::<String>,
                used_at: None::<Timestamp>,
            })
            .await?;
        }
        Ok(())
    })
    .await?;
    inertia::flash("status", format!("{} kode promo berhasil dibuat.", form.quantity))?;
    Ok(Redirect::to(format!("/events/{}/promos", event.slug)))
}

pub async fn show(Params(code): Params<String>) -> laravel::Result<Page> {
    let promo = find_promo(&code).await?;
    let event = Event::find(&promo.event_id).await?.or_abort(404)?;
    Ok(inertia::render(
        "Events/RedeemPromo",
        props! {
            event_title => event.title,
            code => promo.code,
            campaign_name => promo.campaign_name,
            discount_type => promo.discount_type,
            discount_value => promo.discount_value.to_string(),
            used => promo.used_at.is_some(),
        },
    ))
}

pub async fn redeem(Params(code): Params<String>, Valid(form): Valid<RedeemPromoInput>) -> laravel::Result<Redirect> {
    let promo = find_promo(&code).await?;
    if promo.used_at.is_some() {
        inertia::flash("error", "Kode promo ini sudah pernah digunakan.")?;
        return Ok(Redirect::to(format!("/promo/{}", promo.code)));
    }
    let attendee_name = form.name.trim().to_owned();
    let attendee_phone = form.phone.trim().to_owned();
    let redeemed = db::transaction(async |_| {
        let mut locked = EventPromoCode::query()
            .filter(EventPromoCode::id.eq(promo.id.clone()))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        if locked.used_at.is_some() {
            return Ok(false);
        }
        update!(locked {
            attendee_name,
            attendee_phone,
            used_at: Some(laravel::now()),
        })
        .await?;
        Ok(true)
    })
    .await?;
    if !redeemed {
        inertia::flash("error", "Kode promo ini sudah pernah digunakan.")?;
        return Ok(Redirect::to(format!("/promo/{}", promo.code)));
    }
    inertia::flash(
        "status",
        "Promo berhasil diklaim. Tunjukkan konfirmasi ini kepada penyelenggara.",
    )?;
    Ok(Redirect::to(format!("/promo/{}", promo.code)))
}

async fn find_event(slug: &str) -> laravel::Result<Event> {
    Event::query()
        .filter(Event::slug.eq(slug.to_owned()))
        .first()
        .await?
        .or_abort(404)
}

async fn find_promo(code: &str) -> laravel::Result<EventPromoCode> {
    EventPromoCode::query()
        .filter(EventPromoCode::code.eq(code.to_owned()))
        .first()
        .await?
        .or_abort(404)
}
