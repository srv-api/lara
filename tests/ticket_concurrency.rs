use laravel::http::client;
use laravel::mail;
use laravel::model::create;
use laravel::numeric::Decimal;
use laravel::testing::prelude::*;
use serde_json::json;

use app::models::{
    Event, EventJerseyAllocation, EventPromoCode, EventRegistration, EventRegistrationNik, EventZone, User,
};
use app::services::midtrans::fail_pending_registration;

#[laravel::test]
async fn concurrent_ticket_bookings_never_exceed_capacity(app: Application) -> laravel::Result<()> {
    let _mail = mail::fake();

    let owner = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "concurrency_owner",
        email: "concurrency_owner@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;

    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: owner.id,
        public_code: "91001",
        title: "War Tiket Konser",
        slug: "war-tiket-konser",
        tagline: "Kuota terbatas",
        category: "Musik",
        event_type: "offline",
        starts_at: laravel::now(),
        capacity: Some(2),
        is_free: true,
        ticket_price: Decimal::default(),
        status: "published",
        visibility: "public",
    })
    .await?;

    let zone = create!(EventZone {
        id: app::support::ids::next_id("event_zones").await?,
        event_id: event.id.clone(),
        name: "Festival",
        seating_type: "standing",
        price: Decimal::default(),
        capacity: Some(2),
    })
    .await?;

    let url = format!("/events/{}/register", event.slug);
    let r1 = app.post(url.clone()).json(&json!({
        "name": "Pembeli 1",
        "email": "buyer1@test.local",
        "zone_id": zone.id,
        "quantity": 1
    }));
    let r2 = app.post(url.clone()).json(&json!({
        "name": "Pembeli 2",
        "email": "buyer2@test.local",
        "zone_id": zone.id,
        "quantity": 1
    }));
    let r3 = app.post(url.clone()).json(&json!({
        "name": "Pembeli 3",
        "email": "buyer3@test.local",
        "zone_id": zone.id,
        "quantity": 1
    }));
    let r4 = app.post(url.clone()).json(&json!({
        "name": "Pembeli 4",
        "email": "buyer4@test.local",
        "zone_id": zone.id,
        "quantity": 1
    }));
    let r5 = app.post(url).json(&json!({
        "name": "Pembeli 5",
        "email": "buyer5@test.local",
        "zone_id": zone.id,
        "quantity": 1
    }));

    let (res1, res2, res3, res4, res5) = tokio::join!(r1, r2, r3, r4, r5);
    for res in [res1, res2, res3, res4, res5] {
        res.assert_redirect_to("/events/91001/war-tiket-konser");
    }

    let regs = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()) & EventRegistration::status.eq("confirmed"))
        .get()
        .await?;
    assert_eq!(regs.len(), 2, "exactly 2 tickets should be confirmed for capacity 2");

    let updated_event = Event::find(&event.id).await?.expect("event exists");
    assert_eq!(updated_event.registrations_count, 2);
    assert_eq!(updated_event.reserved_count, 0);

    let updated_zone = EventZone::find(&zone.id).await?.expect("zone exists");
    assert_eq!(updated_zone.registered_count, 2);
    assert_eq!(updated_zone.reserved_count, 0);

    Ok(())
}

#[laravel::test]
async fn failed_payment_releases_quota_promo_nik_and_jersey(app: Application) -> laravel::Result<()> {
    let _mail = mail::fake();
    let _http = client::fake().with(
        "app.sandbox.midtrans.com/snap/v1/transactions",
        json!({
            "token": "snap-tok-release",
            "redirect_url": "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-tok-release"
        }),
    );

    let owner = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "release_owner",
        email: "release_owner@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;

    let price: Decimal = "100000.00".parse().unwrap();
    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: owner.id,
        public_code: "91002",
        title: "Fun Run Release Test",
        slug: "fun-run-release-test",
        tagline: "Test rilis kuota",
        category: "Olahraga & Kebugaran",
        event_type: "offline",
        starts_at: laravel::now(),
        capacity: Some(1),
        is_free: false,
        ticket_price: price,
        status: "published",
        visibility: "public",
        jersey_size_selection_enabled: true,
        jersey_sizes: Some(r#"["M"]"#.to_owned()),
        jersey_size_quantities: Some(r#"{"M":1}"#.to_owned()),
    })
    .await?;

    let discount: Decimal = "10000.00".parse().unwrap();
    let promo = create!(EventPromoCode {
        id: app::support::ids::next_id("event_promo_codes").await?,
        event_id: event.id.clone(),
        campaign_name: "Early Bird",
        code: "PROMO-RELEASE-1",
        discount_type: "fixed",
        discount_value: discount,
    })
    .await?;

    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Peserta Satu",
            "email": "peserta1@test.local",
            "ktp_number": "3171000000000001",
            "jersey_size": "M",
            "promo_code": "PROMO-RELEASE-1",
            "quantity": 1
        }))
        .await
        .assert_redirect_to("/events/91002/fun-run-release-test");

    let first_reg = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()))
        .first()
        .await?
        .expect("first registration created");
    assert_eq!(first_reg.promo_code_id.as_deref(), Some(promo.id.as_str()));
    assert_eq!(first_reg.payment_status, "pending");

    let held_event = Event::find(&event.id).await?.unwrap();
    assert_eq!(held_event.reserved_count, 1);

    let locked_promo = EventPromoCode::find(&promo.id).await?.unwrap();
    assert!(locked_promo.used_at.is_some());

    let nik_count = EventRegistrationNik::query()
        .filter(EventRegistrationNik::event_id.eq(event.id.clone()))
        .count()
        .await?;
    assert_eq!(nik_count, 1);

    let alloc = EventJerseyAllocation::query()
        .filter(EventJerseyAllocation::event_id.eq(event.id.clone()) & EventJerseyAllocation::size.eq("M"))
        .first()
        .await?
        .unwrap();
    assert_eq!(alloc.allocated_count, 1);

    // Simulate payment expiration
    fail_pending_registration(&first_reg.id, "expired", json!({ "transaction_status": "expire" })).await?;

    let released_event = Event::find(&event.id).await?.unwrap();
    assert_eq!(released_event.reserved_count, 0);

    let released_promo = EventPromoCode::find(&promo.id).await?.unwrap();
    assert!(released_promo.used_at.is_none());

    let nik_count_after = EventRegistrationNik::query()
        .filter(EventRegistrationNik::event_id.eq(event.id.clone()))
        .count()
        .await?;
    assert_eq!(nik_count_after, 0);

    let alloc_after = EventJerseyAllocation::query()
        .filter(EventJerseyAllocation::event_id.eq(event.id.clone()) & EventJerseyAllocation::size.eq("M"))
        .first()
        .await?
        .unwrap();
    assert_eq!(alloc_after.allocated_count, 0);

    // Second buyer can now reuse the released quota, promo code, NIK, and jersey size
    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Peserta Dua",
            "email": "peserta2@test.local",
            "ktp_number": "3171000000000001",
            "jersey_size": "M",
            "promo_code": "PROMO-RELEASE-1",
            "quantity": 1
        }))
        .await
        .assert_redirect_to("/events/91002/fun-run-release-test");

    let second_reg = EventRegistration::query()
        .filter(EventRegistration::email.eq("peserta2@test.local"))
        .first()
        .await?
        .expect("second registration succeeded after release");
    assert_eq!(second_reg.payment_status, "pending");
    assert_eq!(second_reg.promo_code_id.as_deref(), Some(promo.id.as_str()));

    Ok(())
}
