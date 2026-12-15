use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct Midtrans {
    #[env("MIDTRANS_SERVER_KEY")]
    pub server_key: Option<String>,
    #[env("MIDTRANS_CLIENT_KEY")]
    pub client_key: Option<String>,
    #[env("MIDTRANS_IS_PRODUCTION")]
    pub is_production: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct Google {
    #[env("GOOGLE_CLIENT_ID")]
    pub client_id: Option<String>,
    #[env("GOOGLE_CLIENT_SECRET")]
    pub client_secret: Option<String>,
    #[env("GOOGLE_REDIRECT_URI")]
    pub redirect_uri: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct Turnstile {
    #[env("TURNSTILE_SITE_KEY")]
    pub site_key: Option<String>,
    #[env("TURNSTILE_SECRET_KEY")]
    pub secret_key: Option<String>,
}
