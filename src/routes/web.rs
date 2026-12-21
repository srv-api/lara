use laravel::auth::{Authenticate, RequireVerifiedEmail};
use laravel::http::middleware::Throttle;
use laravel::http::middleware::ValidateSignature;
use laravel::prelude::*;

use crate::http::handlers::{
    account_access, auth, community, creator_profiles, dashboard, event_access, event_payments, event_promos, events,
    help, kyc, links, pages, products, settings, transactions, welcome,
};
use crate::http::middleware::AuthUrlSignature;

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);
    route.get("/language/{locale}", welcome::set_locale);
    route.get("/sitemap-events.xml", welcome::sitemap_events);
    route.get("/login", auth::show_login);
    route
        .post("/login", auth::web_login)
        .middleware(Throttle::per_minute(5).bucket("login"));
    route.get("/register", auth::show_register);
    route
        .post("/register", auth::web_register)
        .middleware(Throttle::per_hour(5).bucket("register"));
    route
        .get("/register/check-username", auth::check_username)
        .middleware(Throttle::per_minute(30).bucket("username-check"));
    route
        .get("/register/check-email", auth::check_email)
        .middleware(Throttle::per_minute(10).bucket("email-check"));
    route.get("/forgot-password", account_access::show_forgot_password);
    route
        .post("/forgot-password", account_access::send_reset_link)
        .middleware(Throttle::per_minute(5).bucket("password-reset-request"));
    route.get("/reset-password/{token}", account_access::show_reset_password);
    route
        .post("/reset-password", account_access::reset_password)
        .middleware(Throttle::per_minute(5).bucket("password-reset"));
    route
        .get("/email/verify", account_access::verification_notice)
        .middleware((Authenticate, AuthUrlSignature));
    route
        .post("/email/verify", account_access::verify_email_code)
        .middleware(Throttle::per_minute(5).bucket("email-verification-code"));
    route.get("/email/verify/{id}/{hash}", account_access::verify_email_link_redirect);
    route
        .post("/email/verification-notification", account_access::resend_verification)
        .middleware(Throttle::per_minute(3).bucket("email-verification"));
    route.get("/auth/google/redirect", account_access::google_redirect);
    route.get("/auth/{provider}/redirect", account_access::social_redirect);
    route.get("/auth/{provider}/callback", account_access::social_callback);
    route.post("/logout", auth::web_logout);
    route.get("/logo.png", async || laravel::http::File::new("public/logo.png"));
    route.get("/favicon.png", async || laravel::http::File::new("public/favicon.png"));
    route.get("/favicon.ico", async || laravel::http::File::new("public/favicon.png"));
    route.get("/policy", pages::policy);
    route.get("/privacy", pages::policy);
    route.get("/privacy-policy", pages::policy);
    route.get("/terms", pages::terms);
    route.get("/terms-of-service", pages::terms);
    route.get("/refund", pages::refund);
    route.get("/refund-policy", pages::refund);
    route.get("/blog", pages::blog);
    route.get("/blog/{slug}", pages::blog_show);
    route.get("/docs", pages::docs);
    route.get("/bantuan", help::index);
    route
        .post("/bantuan", help::send)
        .middleware(Throttle::per_hour(5).bucket("help-form"));
    route
        .get("/bantuan/admin", help::admin_index)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/bantuan/tiket/{code}", help::show);
    route
        .post("/bantuan/tiket/{code}/balas", help::reply)
        .middleware(Throttle::per_hour(30).bucket("help-reply"));
    route.post("/bantuan/tiket/{code}/status", help::update_status);
    route.get("/bantuan/tiket/{code}/lampiran", help::attachment);
    route.get("/bantuan/tiket/{code}/balasan/{reply_id}/lampiran", help::reply_attachment);
    route
        .get("/dashboard", dashboard::index)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/dashboard/advanced", transactions::dashboard).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route
        .get("/dashboard/transactions", transactions::index_page)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/dashboard/advanced/export", dashboard::export).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route
        .get("/dashboard/advanced/registrations", dashboard::registrations)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route
        .get("/settings", settings::index)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route
        .get("/kyc", kyc::index)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route
        .get("/kyc/review", kyc::review)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/kyc/{id}/document/{kind}", kyc::document).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route.get("/shop", async || Redirect::to("/links/create"));
    route
        .get("/links/create", links::index_page)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/community", community::index);
    route.get("/community/create", community::create_page).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route.get("/community/post/{slug}", community::show);
    route.get("/events", events::index);
    route
        .get("/events/search-suggestions", events::search_suggestions)
        .middleware(Throttle::per_minute(180).bucket("event-search-suggestions"));
    route
        .post("/events/{slug}/register", events::store_registration)
        .middleware(Throttle::per_minute(10).bucket("event-register"));
    route
        .post("/events/{slug}/check-promo", events::check_promo)
        .middleware(Throttle::per_minute(20).bucket("event-check-promo"));
    route.get("/events/verify", events::verify_page);
    route
        .post("/events/verify", events::verify_event)
        .middleware(Throttle::per_minute(20).bucket("event-verify"));
    route
        .get("/events/create", events::create_page)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/events/fees", events::fees_page);
    route.get("/events/my-events", events::my_events).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route.get("/events/{slug}/access", event_access::index).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route.get("/event-invitations/{token}", event_access::show_invitation);
    route.get("/events/{slug}/edit", events::edit_page).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route
        .get("/events/{slug}/check-in", events::check_in_station)
        .middleware((Authenticate, RequireVerifiedEmail, AuthUrlSignature));
    route.get("/events/{slug}/attendees", events::attendees).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));
    route.get("/events/{slug}/promos", event_promos::index).middleware((
        Authenticate,
        RequireVerifiedEmail,
        AuthUrlSignature,
    ));

    route
        .middleware(Authenticate)
        .middleware(RequireVerifiedEmail)
        .group(|route| {
            route.post(
                "/dashboard/advanced/registrations/verify",
                dashboard::verify_registration,
            );
            route.post(
                "/dashboard/advanced/registrations/{id}/check-in",
                dashboard::check_in_registration,
            );
            route.post("/dashboard/advanced/withdrawals", dashboard::request_withdrawal);
            route.post("/dashboard/transactions", transactions::store_web);
            route.delete("/dashboard/transactions/{transaction}", transactions::destroy_web);
            route.put("/settings/profile", settings::update_profile);
            route.put("/settings/social-links", settings::update_social_links);
            route.put("/settings/password", settings::change_password);
            route.post("/settings/account/closure", settings::request_account_closure);
            route.post("/settings/account/closure/cancel", settings::cancel_account_closure);
            route.put("/settings/theme", settings::update_theme);
            route.post("/settings/bank", settings::connect_bank);
            route.delete("/settings/bank", settings::disconnect_bank);
            route.post("/kyc", kyc::store);
            route.post("/kyc/{id}/approve", kyc::approve);
            route.post("/kyc/{id}/reject", kyc::reject);
            route.post("/shop", products::store);
            route.delete("/shop/{product}", products::destroy);
            route.put("/shop/{product}/toggle", products::toggle);
            route.post("/links", links::store_browser);
            route.delete("/links/{link}", links::destroy_browser);
            route.post("/community", community::store);
            route.post("/community/post/{slug}/vote", community::vote_post);
            route.post("/community/post/{slug}/comments", community::store_comment);
            route.post("/community/comments/{id}/vote", community::vote_comment);
            route.delete("/community/post/{slug}", community::destroy_post);
            route.delete("/community/comments/{id}", community::destroy_comment);
            route.post("/events/{slug}/access", event_access::store);
            route.put("/events/{slug}/access/{member_id}", event_access::update_member);
            route.delete("/events/{slug}/access/{member_id}", event_access::destroy);
            route.post("/event-invitations/accept", event_access::accept);
            route.delete(
                "/events/{slug}/access/invitations/{invitation_id}",
                event_access::revoke_invitation,
            );
            route.post("/events", events::store_event);
            route.post("/events/upload-banner", events::upload_banner);
            route.put("/events/{slug}", events::update_event);
            route.put("/events/{slug}/toggle-status", events::toggle_status);
            route.post("/events/{slug}/attendees/{id}/check-in", events::check_in);
            route.post("/events/{slug}/promos", event_promos::store);
        });
    route.get("/promo/{code}", event_promos::show);
    route
        .post("/promo/{code}", event_promos::redeem)
        .middleware(Throttle::per_minute(5).bucket("promo-redeem"));
    route
        .get("/events/{slug}/payment/{order_id}", event_payments::show)
        .middleware(ValidateSignature);
    route
        .get("/events/{slug}/payment/{order_id}/status", event_payments::status)
        .middleware(ValidateSignature);
    route
        .get(
            "/events/{slug}/payment/{order_id}/download-qr",
            event_payments::download_qr,
        )
        .middleware(ValidateSignature);
    route
        .post("/events/{slug}/payment/{order_id}/resend", event_payments::resend)
        .middleware(Throttle::per_minute(3).bucket("event-payment-resend"));
    route.get("/events/{code}/{slug}", events::show_by_code);
    route.get("/events/{slug}", events::show);
    route
        .post("/events/{slug}/registrations", events::store_registration)
        .middleware(Throttle::per_minute(10).bucket("event-register"));
    for locale in ["en", "id", "ms", "th", "ja", "ko"] {
        route.get(&format!("/{locale}"), welcome::show_locale);
    }
    route.get("/{slug}", creator_profiles::show);
    route.fallback(async || laravel::abort(404));
}
