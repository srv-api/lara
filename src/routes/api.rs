use laravel::auth::{Authenticate, RequireVerifiedEmail};
use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::{
    guards::SanctumTokens,
    handlers::{
        account_access, auth, buyer_tickets, event_payments, google_auth, links, profile, reports, settings,
        transactions, welcome,
    },
};

pub fn routes(route: &mut Router) {
    route
        .get("/events", welcome::api_events)
        .middleware(Throttle::per_minute(60).bucket("api-events"));
    route
        .post("/auth/register", auth::register)
        .middleware(Throttle::per_hour(5).bucket("register"));
    route
        .post("/auth/login", auth::login)
        .middleware(Throttle::per_minute(5).bucket("login"));
    route
        .post("/auth/google", google_auth::login)
        .middleware(Throttle::per_minute(10).bucket("api-google-login"));
    route
        .post("/auth/forgot-password", account_access::send_reset_link_api)
        .middleware(Throttle::per_minute(5).bucket("password-reset-request"));
    route
        .post("/auth/reset-password", account_access::reset_password_api)
        .middleware(Throttle::per_minute(5).bucket("password-reset"));
    route
        .post("/auth/resend-verification", account_access::resend_verification_api)
        .middleware(Throttle::per_minute(3).bucket("api-email-verification"));
    route
        .post("/midtrans/webhook", event_payments::webhook)
        .middleware(Throttle::per_minute(120).bucket("midtrans-webhook"));

    route.middleware(Authenticate::via::<SanctumTokens>()).group(|route| {
        route.get("/auth/me", auth::me);
        route.post("/auth/logout", auth::logout);
        route
            .post("/auth/verify-email", account_access::verify_email_code_api)
            .middleware(Throttle::per_minute(5).bucket("api-email-verification-code"));
    });

    route
        .middleware(Authenticate::via::<SanctumTokens>())
        .middleware(RequireVerifiedEmail)
        .group(|route| {
            route.get("/v1/links", links::index);
            route.post("/v1/links", links::store);
            route.delete("/v1/links/{link}", links::destroy);
            route.get("/v1/transactions", transactions::index);
            route.post("/v1/transactions", transactions::store);
            route.get("/v1/transactions/{transaction}", transactions::show);
            route.put("/v1/transactions/{transaction}", transactions::update_transaction);
            route.delete("/v1/transactions/{transaction}", transactions::destroy);
            route.get("/v1/profile", profile::show);
            route.put("/v1/profile", profile::update);
            route.get("/v1/settings", settings::api_show);
            route.put("/v1/settings/profile", settings::api_update_profile);
            route.put("/v1/settings/password", settings::api_update_password);
            route.post("/v1/settings/bank/connect", settings::api_connect_bank);
            route.delete("/v1/settings/bank/disconnect", settings::api_disconnect_bank);
            route.get("/v1/reports/summary", reports::summary);
            route.get("/v1/reports/sales-chart", reports::sales_chart);
            route.get("/v1/reports/transactions", reports::transactions);
            route.get("/v1/reports/expenses", reports::expenses);
            route.get("/v1/reports/top-products", reports::top_products);

            // Ticket buyer mobile API (authenticated + verified)
            route.get("/v1/buyer/events/{code}", buyer_tickets::show_event);
            route
                .post("/v1/buyer/events/{code}/check-promo", buyer_tickets::check_promo)
                .middleware(Throttle::per_minute(20).bucket("buyer-check-promo"));
            route
                .post("/v1/buyer/events/{code}/orders", buyer_tickets::store_order)
                .middleware(Throttle::per_minute(10).bucket("buyer-checkout"));
            route.get("/v1/buyer/tickets", buyer_tickets::index_tickets);
            route.get("/v1/buyer/tickets/{order_or_id}", buyer_tickets::show_ticket);
            route.post(
                "/v1/buyer/tickets/{order_or_id}/refresh-payment",
                buyer_tickets::refresh_payment,
            );
            route.post("/v1/buyer/tickets/{order_or_id}/cancel", buyer_tickets::cancel_order);
            route.get("/v1/buyer/bookmarks", buyer_tickets::index_bookmarks);
            route.post("/v1/buyer/bookmarks/{code}", buyer_tickets::store_bookmark);
            route.delete("/v1/buyer/bookmarks/{code}", buyer_tickets::destroy_bookmark);
        });
}
