use laravel::model::create;
use laravel::numeric::Decimal;
use laravel::testing::prelude::*;

use app::models::{Event, User};

#[laravel::test]
async fn the_welcome_page_renders(app: Application) -> laravel::Result<()> {
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Welcome")
        .has("events");
    Ok(())
}

#[laravel::test]
async fn locale_routes_render_and_switch_language(app: Application) -> laravel::Result<()> {
    app.get("/en")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Welcome")
        .equals("locale", "en");

    app.get("/language/id").await.assert_redirect_to("/id");

    Ok(())
}

#[laravel::test]
async fn sitemap_events_returns_xml_with_published_events(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "organizer",
        email: "org@test.local",
        password: "password",
    })
    .await?;

    let price: Decimal = "0.00".parse().unwrap();
    create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: user.id,
        public_code: "31684",
        title: "Workshop Laravel Rust",
        slug: "workshop-laravel-rust",
        tagline: "Belajar web backend",
        category: "Sains & Teknologi",
        event_type: "online",
        starts_at: laravel::now(),
        is_free: true,
        ticket_price: price,
        status: "published",
        visibility: "public",
    })
    .await?;

    app.get("/sitemap-events.xml")
        .await
        .assert_ok()
        .assert_see("workshop-laravel-rust");

    Ok(())
}
