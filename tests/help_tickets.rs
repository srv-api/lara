use app::mail::{SupportRequestMail, SupportTicketReplyMail};
use app::models::{HelpRequest, User};
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn authenticated_user_can_create_and_view_support_ticket(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let mail = mail::fake();

    let response = app
        .post("/bantuan")
        .acting_as(&user)
        .form([
            ("subject", "Kendala pembayaran tiket"),
            ("name", user.name.as_str()),
            ("email", user.email.as_str()),
            ("message", "Pembayaran saya belum terkonfirmasi."),
        ])
        .await;
    response.assert_redirect();

    let ticket = HelpRequest::query()
        .filter(HelpRequest::user_id.eq(user.id.clone()))
        .first()
        .await?
        .expect("ticket should be created");
    let code = ticket.ticket_code.clone().expect("ticket code");
    assert_eq!(ticket.subject, "Kendala pembayaran tiket");
    assert_eq!(ticket.status, "open");

    mail.assert_sent::<SupportRequestMail>();

    app.get("/bantuan")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Public/Help")
        .has("tickets");

    app.get(&format!("/bantuan/tiket/{code}"))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Public/HelpTicket")
        .equals("ticket_code", code.as_str());

    Ok(())
}

#[laravel::test]
async fn guest_can_create_ticket_view_with_token_and_reply(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();

    app.post("/bantuan")
        .form([
            ("subject", "Lupa kode tiket"),
            ("name", "Budi Guest"),
            ("email", "budi@example.com"),
            ("message", "Email konfirmasi saya belum masuk."),
        ])
        .await
        .assert_redirect();

    let ticket = HelpRequest::query()
        .filter(HelpRequest::email.eq("budi@example.com"))
        .first()
        .await?
        .expect("guest ticket should exist");
    let code = ticket.ticket_code.clone().expect("ticket code");
    let token = ticket.access_token.clone().expect("access token");

    app.get(&format!("/bantuan/tiket/{code}"))
        .await
        .assert_not_found();

    app.get(&format!("/bantuan/tiket/{code}?token={token}"))
        .await
        .assert_ok()
        .assert_inertia()
        .component("Public/HelpTicket");

    app.post(&format!("/bantuan/tiket/{code}/balas?token={token}"))
        .form([("message", "Ini detail tambahan dari saya."), ("token", token.as_str())])
        .await
        .assert_redirect();

    app.assert_database_has(
        "help_request_replies",
        json!({
            "help_request_id": ticket.id,
            "sender_type": "user",
            "message": "Ini detail tambahan dari saya.",
        }),
    )
    .await;

    mail.assert_sent::<SupportTicketReplyMail>();

    Ok(())
}

#[laravel::test]
async fn other_user_cannot_access_private_ticket(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let stranger = User::factory().create().await?;

    let ticket = create!(HelpRequest {
        id: app::support::ids::next_id("help_requests").await?,
        user_id: Some(owner.id.clone()),
        ticket_code: Some("TCK-PRIV0001".to_owned()),
        access_token: Some("secret-token-123".to_owned()),
        subject: "Masalah akun",
        status: "open",
        name: owner.name.clone(),
        email: owner.email.clone(),
        message: "Tolong bantu akun saya.",
    })
    .await?;

    app.get(&format!("/bantuan/tiket/{}", ticket.ticket_code.as_deref().unwrap()))
        .acting_as(&stranger)
        .await
        .assert_not_found();

    app.post(&format!("/bantuan/tiket/{}/balas", ticket.ticket_code.as_deref().unwrap()))
        .acting_as(&stranger)
        .form([("message", "Coba balas ilegal")])
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn superadmin_can_manage_and_reply_to_tickets(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let admin = create!(User {
        id: app::support::ids::next_id("users").await?,
        name: "Support Admin",
        email: "admin@petcah.local",
        password: "password",
        email_verified_at: laravel::now(),
        role: "superadmin",
    })
    .await?;
    let mail = mail::fake();

    let ticket = create!(HelpRequest {
        id: app::support::ids::next_id("help_requests").await?,
        user_id: Some(owner.id.clone()),
        ticket_code: Some("TCK-ADM00001".to_owned()),
        access_token: Some("admin-test-token".to_owned()),
        subject: "Pencairan dana event",
        status: "open",
        name: owner.name.clone(),
        email: owner.email.clone(),
        message: "Kapan dana event saya cair?",
    })
    .await?;

    app.get("/bantuan/admin")
        .acting_as(&owner)
        .await
        .assert_forbidden();

    app.get("/bantuan/admin")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Help/Admin")
        .has("tickets");

    app.post("/bantuan/tiket/TCK-ADM00001/balas")
        .acting_as(&admin)
        .form([("message", "Dana sudah kami proses hari ini.")])
        .await
        .assert_redirect();

    let updated = HelpRequest::find_or_fail(&ticket.id).await?;
    assert_eq!(updated.status, "answered");

    app.assert_database_has(
        "help_request_replies",
        json!({
            "help_request_id": ticket.id,
            "sender_type": "admin",
            "message": "Dana sudah kami proses hari ini.",
        }),
    )
    .await;

    mail.assert_sent_where::<SupportTicketReplyMail>(|m| m.has_to(&owner.email));

    app.post("/bantuan/tiket/TCK-ADM00001/status")
        .acting_as(&owner)
        .form([("status", "closed")])
        .await
        .assert_redirect();

    let closed = HelpRequest::find_or_fail(ticket.id).await?;
    assert_eq!(closed.status, "closed");

    Ok(())
}
