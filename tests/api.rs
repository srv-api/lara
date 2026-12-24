use laravel::mail;
use laravel::model::create;
use laravel::numeric::Decimal;
use laravel::testing::prelude::*;
use serde_json::json;
use sha2::{Digest, Sha512};

use app::mail::EventTicketConfirmedMail;
use app::models::{Event, EventRegistration, EventZone, User};

#[laravel::test]
async fn protected_api_requires_bearer_token(app: Application) -> laravel::Result<()> {
    app.get("/api/v1/links").await.assert_unauthorized();
    app.get("/api/public/v1/ping").await.assert_not_found();
    Ok(())
}

#[laravel::test]
async fn midtrans_webhook_rejects_invalid_signature(app: Application) -> laravel::Result<()> {
    app.post("/api/midtrans/webhook")
        .json(&json!({
            "order_id": "EVTPAY-999-TEST",
            "status_code": "200",
            "gross_amount": "100000.00",
            "signature_key": "invalid-signature",
            "transaction_status": "settlement"
        }))
        .await
        .assert_forbidden();
    Ok(())
}

#[laravel::test]
async fn midtrans_webhook_confirms_paid_event_idempotently(app: Application) -> laravel::Result<()> {
    let mail_fake = mail::fake();

    let creator = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "kreatoruji",
        email: "kreator@test.local",
        password: "password",
    })
    .await?;

    let price: Decimal = "150000.00".parse().unwrap();
    let total: Decimal = "300000.00".parse().unwrap();
    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: creator.id,
        public_code: "58142",
        title: "Konser Uji",
        slug: "konser-uji",
        tagline: "Konser musik",
        category: "Musik",
        event_type: "offline",
        seating_mode: "zoned",
        starts_at: laravel::now(),
        is_free: false,
        ticket_price: price.clone(),
        status: "published",
        visibility: "public",
    })
    .await?;

    let zone = create!(EventZone {
        id: app::support::ids::next_id("event_zones").await?,
        event_id: event.id.clone(),
        name: "VIP",
        seating_type: "numbered",
        price: price.clone(),
        capacity: Some(20),
        seat_prefix: Some("V-".to_owned()),
        seat_start: Some(1),
        badge_color: "#C20E2F",
    })
    .await?;

    let order_id = format!("EVTPAY-{}-WEBHOOK1", event.id);
    let reg = create!(EventRegistration {
        id: app::support::ids::next_id("event_registrations").await?,
        event_id: event.id.clone(),
        event_zone_id: Some(zone.id.clone()),
        zone_name: Some("VIP".to_owned()),
        name: "Budi Santoso",
        email: "budi@test.local",
        ticket_code: "TKT-WEBH01",
        quantity: 2,
        unit_price: price,
        total_amount: total,
        status: "pending",
        payment_status: "pending",
        order_id: Some(order_id.clone()),
        payment_type: Some("snap".to_owned()),
    })
    .await?;

    let sig = hex::encode(Sha512::digest(
        format!("{order_id}200300000.00SB-Mid-server-testing").as_bytes(),
    ));
    let payload = json!({
        "order_id": order_id,
        "status_code": "200",
        "gross_amount": "300000.00",
        "signature_key": sig,
        "transaction_status": "settlement",
        "fraud_status": "accept"
    });

    app.post("/api/midtrans/webhook").json(&payload).await.assert_ok();
    // Replay webhook to verify idempotency
    app.post("/api/midtrans/webhook").json(&payload).await.assert_ok();

    let updated_reg = EventRegistration::find(reg.id).await?.unwrap();
    assert_eq!(updated_reg.status, "confirmed");
    assert_eq!(updated_reg.payment_status, "paid");
    assert_eq!(updated_reg.seat_numbers.as_deref(), Some("[\"V-01\",\"V-02\"]"));

    let updated_event = Event::find(event.id).await?.unwrap();
    assert_eq!(updated_event.registrations_count, 2);

    let updated_zone = EventZone::find(zone.id).await?.unwrap();
    assert_eq!(updated_zone.registered_count, 2);

    mail_fake.assert_sent_times::<EventTicketConfirmedMail>(1);

    Ok(())
}
