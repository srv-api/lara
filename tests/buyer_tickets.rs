use laravel::mail;
use laravel::model::create;
use laravel::numeric::Decimal;
use laravel::testing::prelude::*;
use serde_json::json;
use sha2::{Digest, Sha256};

use app::models::{Event, EventPromoCode, EventRegistration, EventZone, PersonalAccessToken, User};

async fn create_bearer_token(user: &User) -> laravel::Result<String> {
    let plain = laravel::str::uuid().to_string();
    let digest = hex::encode(Sha256::digest(plain.as_bytes()));
    let token = create!(PersonalAccessToken {
        id: app::support::ids::next_id("personal_access_tokens").await?,
        tokenable_type: "App\\Models\\User",
        tokenable_id: user.id.clone(),
        name: "mobile-test",
        token: digest,
        abilities: Some("[\"*\"]".to_owned()),
    })
    .await?;
    Ok(format!("{}|{}", token.id, plain))
}

#[laravel::test]
async fn buyer_endpoints_require_authentication_and_verified_email(app: Application) -> laravel::Result<()> {
    app.get("/api/v1/buyer/tickets").await.assert_unauthorized();
    app.get("/api/v1/buyer/bookmarks").await.assert_unauthorized();
    app.post("/api/v1/buyer/events/12345/orders")
        .json(&json!({}))
        .await
        .assert_unauthorized();

    let unverified = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "unverifiedbuyer",
        email: "unverified@test.local",
        password: "password",
    })
    .await?;
    let token = create_bearer_token(&unverified).await?;

    app.get("/api/v1/buyer/tickets")
        .header("Authorization", format!("Bearer {token}"))
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn buyer_can_view_event_bookmark_check_promo_and_buy_free_ticket(app: Application) -> laravel::Result<()> {
    let _mail_fake = mail::fake();

    let creator = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "eventcreator",
        email: "creator@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;

    let buyer = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "buyerone",
        email: "buyer1@test.local",
        email_verified_at: laravel::now(),
        password: "password",
        whatsapp: Some("081234567890".to_owned()),
    })
    .await?;
    let buyer_token = create_bearer_token(&buyer).await?;

    let price: Decimal = "100000.00".parse().unwrap();
    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: creator.id,
        public_code: "77881",
        title: "Workshop Rust Mobile",
        slug: "workshop-rust-mobile",
        tagline: "Belajar API mobile",
        category: "Teknologi",
        event_type: "offline",
        seating_mode: "zoned",
        starts_at: laravel::now(),
        capacity: Some(100),
        is_free: false,
        ticket_price: price.clone(),
        status: "published",
        visibility: "public",
    })
    .await?;

    let zone = create!(EventZone {
        id: app::support::ids::next_id("event_zones").await?,
        event_id: event.id.clone(),
        name: "Reguler",
        seating_type: "free",
        price: price.clone(),
        capacity: Some(50),
        badge_color: "#2563EB",
    })
    .await?;

    let discount_val: Decimal = "100.00".parse().unwrap();
    create!(EventPromoCode {
        id: app::support::ids::next_id("event_promo_codes").await?,
        event_id: event.id.clone(),
        campaign_name: "Gratis 100%",
        code: "FREE100",
        discount_type: "percent",
        discount_value: discount_val,
    })
    .await?;

    // 1. Event detail
    let detail_json = app
        .get("/api/v1/buyer/events/77881")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .await
        .assert_ok()
        .json();
    assert_eq!(detail_json["success"], true);
    assert_eq!(detail_json["event"]["public_code"], "77881");
    assert_eq!(detail_json["zones"][0]["remaining_capacity"], 50);

    // 2. Bookmark add -> list -> remove
    app.post("/api/v1/buyer/bookmarks/77881")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .await
        .assert_ok();

    let bm_list = app
        .get("/api/v1/buyer/bookmarks")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .await
        .assert_ok()
        .json();
    assert_eq!(bm_list["bookmarks"].as_array().map(|a| a.len()), Some(1));

    app.delete("/api/v1/buyer/bookmarks/77881")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .await
        .assert_ok();

    // 3. Check promo
    let promo_json = app
        .post("/api/v1/buyer/events/77881/check-promo")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .json(&json!({
            "code": "FREE100",
            "zone_id": zone.id,
            "quantity": 2
        }))
        .await
        .assert_ok()
        .json();
    assert_eq!(promo_json["valid"], true);
    assert_eq!(promo_json["payable_amount"], 0.0);

    // 4. Buy ticket with promo (100% free -> instant confirmed)
    let order_json = app
        .post("/api/v1/buyer/events/77881/orders")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .json(&json!({
            "zone_id": zone.id,
            "quantity": 2,
            "promo_code": "FREE100",
            "ktp_number": "3201010101010001",
            "gender": "pria",
            "attendees": [
                {
                    "name": "Peserta Kedua",
                    "ktp_number": "3201010101010002",
                    "gender": "wanita"
                }
            ]
        }))
        .await
        .assert_created()
        .json();

    assert_eq!(order_json["success"], true);
    assert_eq!(order_json["requires_payment"], false);
    assert_eq!(order_json["ticket"]["status"], "confirmed");
    assert_eq!(order_json["ticket"]["user_id"], buyer.id);
    assert_eq!(
        order_json["ticket"]["ticket_codes"].as_array().map(|a| a.len()),
        Some(2)
    );

    let reg_id = order_json["ticket"]["id"].as_i64().unwrap();

    // 5. List buyer tickets & show detail
    let tickets_json = app
        .get("/api/v1/buyer/tickets?status=paid")
        .header("Authorization", format!("Bearer {buyer_token}"))
        .await
        .assert_ok()
        .json();
    assert_eq!(tickets_json["tickets"].as_array().map(|a| a.len()), Some(1));

    let show_json = app
        .get(format!("/api/v1/buyer/tickets/{reg_id}"))
        .header("Authorization", format!("Bearer {buyer_token}"))
        .await
        .assert_ok()
        .json();
    assert_eq!(show_json["ticket"]["id"], reg_id);
    assert_eq!(show_json["ticket"]["event"]["public_code"], "77881");

    // 6. Other buyer cannot access this ticket
    let other_buyer = create!(User {
        name: "otherbuyer",
        email: "other@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;
    let other_token = create_bearer_token(&other_buyer).await?;

    app.get(format!("/api/v1/buyer/tickets/{reg_id}"))
        .header("Authorization", format!("Bearer {other_token}"))
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn buyer_can_cancel_pending_order_and_release_quota(app: Application) -> laravel::Result<()> {
    let creator = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "creatorcancel",
        email: "creatorcancel@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;
    let buyer = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "buyercancel",
        email: "buyercancel@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;
    let token = create_bearer_token(&buyer).await?;

    let price: Decimal = "50000.00".parse().unwrap();
    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: creator.id,
        public_code: "99112",
        title: "Konser Cancel Test",
        slug: "konser-cancel-test",
        tagline: "Uji cancel",
        category: "Musik",
        event_type: "offline",
        starts_at: laravel::now(),
        capacity: Some(10),
        reserved_count: 2,
        is_free: false,
        ticket_price: price.clone(),
        status: "published",
        visibility: "public",
    })
    .await?;

    let order_id = format!("EVTPAY-{}-CANCEL1", event.id);
    let payable: Decimal = "103500.00".parse().unwrap();
    create!(EventRegistration {
        id: app::support::ids::next_id("event_registrations").await?,
        event_id: event.id.clone(),
        user_id: Some(buyer.id.clone()),
        name: buyer.name.clone(),
        email: buyer.email.clone(),
        ticket_code: "TKT-CANCEL01",
        quantity: 2,
        unit_price: price,
        total_amount: "100000.00".parse::<Decimal>().unwrap(),
        service_fee: "3500.00".parse::<Decimal>().unwrap(),
        payable_amount: payable,
        status: "pending",
        payment_status: "pending",
        order_id: Some(order_id.clone()),
    })
    .await?;

    let cancel_json = app
        .post(format!("/api/v1/buyer/tickets/{order_id}/cancel"))
        .header("Authorization", format!("Bearer {token}"))
        .await
        .assert_ok()
        .json();

    assert_eq!(cancel_json["success"], true);
    assert_eq!(cancel_json["ticket"]["payment_status"], "cancelled");
    assert_eq!(cancel_json["ticket"]["status"], "cancelled");

    let updated_event = Event::find(event.id).await?.unwrap();
    assert_eq!(updated_event.reserved_count, 0);

    Ok(())
}
