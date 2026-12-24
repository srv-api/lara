use laravel::http::client;
use laravel::mail;
use laravel::model::create;
use laravel::numeric::Decimal;
use laravel::testing::prelude::*;
use serde_json::json;

use app::http::handlers::event_payments;
use app::mail::{EventPaymentLinkMail, EventTicketConfirmedMail};
use app::models::{Event, EventRegistration, EventZone, Link, Tip, User, UserKyc};

#[laravel::test]
async fn event_creation_requires_approved_kyc(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "nokyc",
        email: "nokyc@test.local",
        password: "password",
    })
    .await?;

    app.get("/events/create")
        .acting_as(&user)
        .await
        .assert_redirect_to("/kyc");

    Ok(())
}

#[laravel::test]
async fn kyc_approved_creator_can_create_event_and_email_only_snap_flow_works(app: Application) -> laravel::Result<()> {
    let mail_fake = mail::fake();
    let _http = client::fake()
        .with(
            "app.sandbox.midtrans.com/snap/v1/transactions",
            json!({
                "token": "snap-tok-123",
                "redirect_url": "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-tok-123"
            }),
        )
        .with(
            "api.sandbox.midtrans.com/v2/*",
            json!({
                "transaction_status": "settlement",
                "fraud_status": "accept",
                "gross_amount": "500000.00"
            }),
        );

    let creator = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "musikkreator",
        email: "musik@test.local",
        password: "password",
    })
    .await?;

    create!(UserKyc {
        id: app::support::ids::next_id("user_kycs").await?,
        user_id: creator.id.clone(),
        full_name: "Kreator Terverifikasi",
        nik: "3171234567890001",
        ktp_path: "kyc/ktp.png",
        npwp_number: "123456789012345",
        npwp_path: "kyc/npwp.png",
        status: "approved",
    })
    .await?;

    let zones_json = serde_json::to_string(&json!([
        {
            "name": "VIP Front",
            "seating_type": "numbered",
            "price": 250000,
            "capacity": 30,
            "seat_prefix": "VIP-",
            "seat_start": 1,
            "badge_color": "#C20E2F"
        },
        {
            "name": "Festival",
            "seating_type": "standing",
            "price": 100000,
            "capacity": 100,
            "badge_color": "#0F172A"
        }
    ]))?;

    app.post("/events")
        .acting_as(&creator)
        .form([
            ("title", "Malam Musik Indie"),
            ("tagline", "Konser eksklusif 18+"),
            ("category", "Musik"),
            ("event_type", "offline"),
            ("age_restriction", "18+"),
            ("seating_mode", "zoned"),
            ("starts_at", "2026-12-25T19:00:00Z"),
            ("venue_name", "Hall Senayan"),
            ("city", "Jakarta"),
            ("banner_url", "https://example.com/banner.jpg"),
            ("status", "published"),
            ("visibility", "public"),
            ("zones_json", zones_json.as_str()),
        ])
        .await
        .assert_redirect_to("/events/my-events");

    let event = Event::query()
        .filter(Event::slug.eq("malam-musik-indie"))
        .first()
        .await?
        .expect("event created");
    assert_eq!(event.category, "Musik");
    assert_eq!(event.age_restriction, "18+");
    assert_eq!(event.min_age, Some(18));

    let zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id.clone()))
        .order_by(EventZone::price.desc())
        .get()
        .await?;
    assert_eq!(zones.len(), 2);
    let vip = zones.into_iter().find(|z| z.name == "VIP Front").unwrap();

    // Paid booking: MUST redirect back to /events/{slug}, send Snap link by email, and keep quota 0 while pending
    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Siti Aminah",
            "email": "siti@test.local",
            "phone": "08123456789",
            "attendee_age": 22,
            "zone_id": vip.id,
            "quantity": 2,
            "agree_age": true
        }))
        .await
        .assert_redirect_to("/events/malam-musik-indie");

    let event_after_pending = Event::find(&event.id).await?.unwrap();
    assert_eq!(event_after_pending.registrations_count, 0);

    mail_fake.assert_sent_where::<EventPaymentLinkMail>(|sent| {
        sent.has_to("siti@test.local") && sent.mailable().payment_url.contains("/payment/")
    });

    let reg = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id.clone()))
        .first()
        .await?
        .expect("registration exists");
    let order_id = reg.order_id.clone().unwrap();

    // Resend keeps user on /events/{slug} and sends another email
    app.post(format!("/events/{}/payment/{}/resend", event.slug, order_id))
        .json(&json!({ "email": "siti@test.local" }))
        .await
        .assert_redirect_to("/events/malam-musik-indie");
    mail_fake.assert_sent_times::<EventPaymentLinkMail>(2);

    // Visiting signed status URL settles via mocked Midtrans /v2/{order_id}/status
    let signed_status =
        laravel::url::temporary_signed_route(event_payments::status, 24.hours(), (&event.slug, &order_id))?;
    app.get(&signed_status)
        .await
        .assert_ok()
        .assert_json(json!({ "is_paid": true, "status": "confirmed" }));

    let settled_reg = EventRegistration::find(reg.id).await?.unwrap();
    assert_eq!(settled_reg.payment_status, "paid");
    assert_eq!(settled_reg.seat_numbers.as_deref(), Some("[\"VIP-01\",\"VIP-02\"]"));
    let settled_event = Event::find(event.id).await?.unwrap();
    assert_eq!(settled_event.registrations_count, 2);

    mail_fake.assert_sent_times::<EventTicketConfirmedMail>(1);

    Ok(())
}

#[laravel::test]
async fn advanced_dashboard_and_xlsx_export_use_real_postgres_data(app: Application) -> laravel::Result<()> {
    let creator = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "analyticuser",
        email: "analytics@test.local",
        password: "password",
    })
    .await?;

    create!(Tip {
        id: app::support::ids::next_id("tips").await?,
        user_id: creator.id.clone(),
        order_id: "TIP-REAL-1",
        donor_name: "Sultan Live",
        donor_email: Some("sultan@test.local".to_owned()),
        amount: 75000,
        message: Some("Keren!".to_owned()),
        status: "settlement",
    })
    .await?;

    create!(Link {
        id: app::support::ids::next_id("links").await?,
        user_id: creator.id.clone(),
        title: "Link Utama",
        slug: "link-utama",
        url: "https://example.com",
        clicks: 42,
    })
    .await?;

    let price: Decimal = "50000.00".parse().unwrap();
    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: creator.id.clone(),
        public_code: "82936",
        title: "Seminar Rust",
        slug: "seminar-rust",
        tagline: "Praktik backend",
        category: "Sains & Teknologi",
        event_type: "online",
        starts_at: laravel::now(),
        is_free: false,
        ticket_price: price.clone(),
        status: "published",
        visibility: "public",
    })
    .await?;

    create!(EventRegistration {
        id: app::support::ids::next_id("event_registrations").await?,
        event_id: event.id,
        name: "Andi",
        email: "andi@test.local",
        ticket_code: "TKT-ANA01",
        quantity: 1,
        unit_price: price.clone(),
        total_amount: price,
        status: "confirmed",
        payment_status: "paid",
        order_id: Some("EVTPAY-ANA-1".to_owned()),
    })
    .await?;

    app.get("/dashboard")
        .acting_as(&creator)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard/Index")
        .equals("stats.total_tip_revenue", 75000)
        .equals("stats.total_event_revenue", 50000.0);

    app.get("/dashboard/advanced?range=30d")
        .acting_as(&creator)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard/Advanced")
        .equals("summary.combined_revenue", 125000.0);

    let export_res = app
        .get("/dashboard/advanced/export?range=30d")
        .acting_as(&creator)
        .await;
    export_res.assert_ok();
    assert!(
        export_res
            .header("content-type")
            .unwrap_or_default()
            .contains("spreadsheetml.sheet")
    );
    let body = export_res.text();
    assert!(body.starts_with("PK"), "expected ZIP/XLSX magic header");
    assert!(body.contains("Ringkasan") && body.contains("Riwayat Tip") && body.contains("Performa Event"));

    Ok(())
}

#[laravel::test]
async fn running_event_assigns_sequential_bib_numbers_per_category(app: Application) -> laravel::Result<()> {
    let creator = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "racedirector",
        email: "race@test.local",
        password: "password",
    })
    .await?;
    create!(UserKyc {
        id: app::support::ids::next_id("user_kycs").await?,
        user_id: creator.id.clone(),
        full_name: "Race Director",
        nik: "3171234567890002",
        ktp_path: "kyc/ktp.png",
        npwp_number: "123456789012346",
        npwp_path: "kyc/npwp.png",
        status: "approved",
    })
    .await?;

    let zones_json = serde_json::to_string(&json!([
        {
            "name": "5K Fun Run",
            "seating_type": "free",
            "price": 0,
            "capacity": 50,
            "bib_prefix": "5K-"
        },
        {
            "name": "10K",
            "seating_type": "free",
            "price": 0,
            "capacity": 50,
            "bib_prefix": "10K-"
        }
    ]))?;

    app.post("/events")
        .acting_as(&creator)
        .json(&json!({
            "title": "Petcah Race 2026",
            "category": "Olahraga & Kebugaran",
            "event_type": "offline",
            "starts_at": "2026-12-28T06:00:00Z",
            "venue_name": "GBK",
            "city": "Jakarta",
            "status": "published",
            "visibility": "public",
            "bib_enabled": true,
            "bib_prefix": "BIB-",
            "bib_start": 100,
            "bib_digits": 5,
            "zones_json": zones_json,
        }))
        .await
        .assert_redirect_to("/events/my-events");

    let event = Event::query()
        .filter(Event::slug.eq("petcah-race-2026"))
        .first()
        .await?
        .expect("running event created");
    assert!(event.bib_enabled);
    assert_eq!(event.bib_start, 100);
    assert_eq!(event.bib_digits, 5);
    assert_eq!(event.max_tickets_per_order, 1);

    let zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id.clone()))
        .order_by(EventZone::price)
        .get()
        .await?;
    let five_k = zones.iter().find(|zone| zone.name == "5K Fun Run").unwrap();
    let ten_k = zones.iter().find(|zone| zone.name == "10K").unwrap();
    assert_eq!(five_k.bib_prefix.as_deref(), Some("5K-"));
    assert_eq!(ten_k.bib_prefix.as_deref(), Some("10K-"));

    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Pelari Pertama",
            "email": "pelari1@test.local",
            "zone_id": five_k.id,
            "quantity": 1
        }))
        .await
        .assert_redirect_to("/events/petcah-race-2026");

    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Pelari Kedua",
            "email": "pelari2@test.local",
            "zone_id": five_k.id,
            "quantity": 1
        }))
        .await
        .assert_redirect_to("/events/petcah-race-2026");

    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Pelari Ketiga",
            "email": "pelari3@test.local",
            "zone_id": ten_k.id,
            "quantity": 1
        }))
        .await
        .assert_redirect_to("/events/petcah-race-2026");

    app.post(format!("/events/{}/register", event.slug))
        .json(&json!({
            "name": "Pelari Borongan",
            "email": "pelari4@test.local",
            "zone_id": five_k.id,
            "quantity": 2
        }))
        .await
        .assert_redirect_to("/events/petcah-race-2026");

    assert!(
        EventRegistration::first_where(EventRegistration::email.eq("pelari4@test.local"))
            .await?
            .is_none(),
        "multi-ticket registration must be rejected for BIB events"
    );
    let event_after_rejection = Event::find(event.id).await?.expect("event still exists");
    assert_eq!(event_after_rejection.registrations_count, 3);
    assert_eq!(event_after_rejection.reserved_count, 0);

    let first = EventRegistration::first_where(EventRegistration::email.eq("pelari1@test.local"))
        .await?
        .expect("first registration");
    assert_eq!(first.payment_status, "free");
    assert_eq!(first.bib_numbers.as_deref(), Some("[\"5K-00100\"]"));

    let second = EventRegistration::first_where(EventRegistration::email.eq("pelari2@test.local"))
        .await?
        .expect("second registration");
    assert_eq!(second.bib_numbers.as_deref(), Some("[\"5K-00101\"]"));

    let third = EventRegistration::first_where(EventRegistration::email.eq("pelari3@test.local"))
        .await?
        .expect("third registration");
    assert_eq!(third.bib_numbers.as_deref(), Some("[\"10K-00102\"]"));

    let bib_export = app
        .get(format!("/events/{}/attendees?export=bib", event.slug))
        .acting_as(&creator)
        .follow_redirects()
        .await;
    bib_export.assert_ok();
    let bib_csv = bib_export.text();
    assert!(bib_csv.contains("5K-00100") && bib_csv.contains("5K-00101") && bib_csv.contains("10K-00102"));
    assert!(!bib_csv.contains("Pelari Borongan"));

    Ok(())
}
