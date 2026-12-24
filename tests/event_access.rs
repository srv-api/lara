use laravel::model::create;
use laravel::testing::prelude::*;
use serde_json::json;

use app::models::{Event, EventMember, EventRegistration, User};

#[laravel::test]
async fn event_owner_can_assign_and_revoke_scoped_team_access(app: Application) -> laravel::Result<()> {
    let owner = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "eventowner",
        email: "eventowner@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;
    let member = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "eventstaff",
        email: "eventstaff@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;
    let stranger = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "eventstranger",
        email: "eventstranger@test.local",
        email_verified_at: laravel::now(),
        password: "password",
    })
    .await?;
    let event = create!(Event {
        id: app::support::ids::next_id("events").await?,
        user_id: owner.id.clone(),
        public_code: "74215",
        title: "Konferensi Komunitas",
        slug: "konferensi-komunitas",
        tagline: "Acara komunitas",
        starts_at: laravel::now(),
    })
    .await?;
    create!(EventRegistration {
        id: app::support::ids::next_id("event_registrations").await?,
        event_id: event.id.clone(),
        name: "Peserta Contoh",
        email: "peserta-rahasia@test.local",
        phone: Some("081234567890".to_owned()),
        ticket_code: "TKT-TEAM01",
        status: "confirmed",
        payment_status: "free",
    })
    .await?;

    app.post(format!("/events/{}/access", event.slug))
        .acting_as(&owner)
        .form([("email", member.email.as_str()), ("role", "checkin_staff")])
        .await
        .assert_redirect_to(format!("/events/{}/access", event.slug));

    let membership = EventMember::query()
        .filter(EventMember::event_id.eq(event.id.clone()) & EventMember::user_id.eq(member.id.clone()))
        .first()
        .await?
        .expect("team access should be stored");
    assert_eq!(membership.role, "checkin_staff");

    app.get(format!("/events/{}/attendees", event.slug))
        .acting_as(&member)
        .await
        .assert_inertia()
        .component("Events/Attendees")
        .equals("can_export", false)
        .equals("can_view_contacts", false)
        .equals("registrations.0.email", json!(null))
        .equals("registrations.0.phone", json!(null))
        .equals("registrations.0.total_amount", "0");

    app.get(format!("/events/{}/attendees?export=csv", event.slug))
        .acting_as(&member)
        .await
        .assert_not_found();
    app.get(format!("/events/{}/edit", event.slug))
        .acting_as(&member)
        .await
        .assert_not_found();
    app.get(format!("/events/{}/attendees", event.slug))
        .acting_as(&stranger)
        .await
        .assert_not_found();
    app.get(format!("/events/{}/access", event.slug))
        .acting_as(&member)
        .await
        .assert_not_found();

    app.post(format!("/events/{}/access", event.slug))
        .acting_as(&owner)
        .form([("email", member.email.as_str()), ("role", "event_manager")])
        .await
        .assert_redirect_to(format!("/events/{}/access", event.slug));
    app.get(format!("/events/{}/edit", event.slug))
        .acting_as(&member)
        .await
        .assert_inertia()
        .component("Events/Form");

    app.post(format!("/events/{}/access", event.slug))
        .acting_as(&owner)
        .form([("email", member.email.as_str()), ("role", "attendee_manager")])
        .await
        .assert_redirect_to(format!("/events/{}/access", event.slug));
    app.get(format!("/events/{}/attendees", event.slug))
        .acting_as(&member)
        .await
        .assert_inertia()
        .component("Events/Attendees")
        .equals("can_export", true)
        .equals("can_view_contacts", true);

    app.delete(format!("/events/{}/access/{}", event.slug, membership.id))
        .acting_as(&owner)
        .await
        .assert_redirect_to(format!("/events/{}/access", event.slug));
    app.get(format!("/events/{}/attendees", event.slug))
        .acting_as(&member)
        .await
        .assert_not_found();

    Ok(())
}
