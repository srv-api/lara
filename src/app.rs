use laravel::config::mail::MailerConfig;
use laravel::foundation::ApplicationBuilder;
use laravel::{Application, inertia, model};

use crate::http::middleware::HandleInertiaRequests;
use crate::models::User;
use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_config(|config, env| {
            config.set(crate::config::mail::SmtpSettings {
                host: env.get("MAIL_HOST"),
                port: env.get("MAIL_PORT"),
                username: env.get("MAIL_USERNAME"),
                password: env.get("MAIL_PASSWORD"),
                encryption: env.get("MAIL_ENCRYPTION"),
            });
            config.mail.add_mailer("smtp", MailerConfig::custom("smtp"));
        })
        .with_services(|app| {
            app.mail().extend("smtp", async |app, _mailer| {
                let settings = app.config().section::<crate::config::mail::SmtpSettings>().clone();
                crate::config::mail::SmtpTransport::connect(settings)
            });
        })
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_middleware(|middleware, _| {
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
