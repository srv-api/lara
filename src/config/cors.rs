use laravel::config;
use laravel::config::cors::{Allowed, Cors};
use laravel::time::ToSpan;

#[config::section]
fn cors() -> Cors {
    let configured_origins: Vec<String> = std::env::var("CORS_ALLOWED_ORIGINS")
        .ok()
        .or_else(|| std::env::var("APP_URL").ok())
        .map(|raw| {
            raw.split(',')
                .map(str::trim)
                .filter(|origin| !origin.is_empty())
                .map(|origin| origin.trim_end_matches('/').to_owned())
                .collect()
        })
        .unwrap_or_default();

    let origins = if configured_origins.is_empty() {
        Allowed::Any
    } else {
        Allowed::only(configured_origins)
    };

    Cors {
        paths: vec!["api/*".to_owned()],
        methods: Allowed::Any,
        origins,
        origin_patterns: Vec::new(),
        headers: Allowed::Any,
        exposed_headers: Vec::new(),
        max_age: Some(0.seconds().into()),
        credentials: false,
    }
}
