use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::{Value, json};

use crate::models::{Event, EventCategory, EventZone};

#[derive(Serialize)]
pub struct LandingEventCard {
    pub id: String,
    pub public_code: String,
    pub slug: String,
    pub title: String,
    pub description: Option<String>,
    pub category: String,
    pub event_type: String,
    pub age_restriction: String,
    pub min_age: Option<i32>,
    pub max_age: Option<i32>,
    pub banner_url: Option<String>,
    pub starts_at: String,
    pub city: Option<String>,
    pub venue_name: Option<String>,
    pub location: Option<String>,
    pub seating_mode: String,
    pub price: f64,
    pub min_zone_price: f64,
    pub max_zone_price: f64,
    pub zones_count: usize,
    pub capacity: Option<i32>,
    pub registrations_count: i32,
}

async fn fetch_landing_data() -> laravel::Result<(Vec<LandingEventCard>, Vec<String>)> {
    let events = Event::query()
        .filter(Event::status.eq("published") & Event::visibility.eq("public"))
        .order_by(Event::starts_at)
        .limit(12)
        .get()
        .await?;

    let categories: Vec<String> = EventCategory::query()
        .order_by(EventCategory::name)
        .get()
        .await?
        .into_iter()
        .map(|category| category.name)
        .collect();

    let mut cards = Vec::with_capacity(events.len());
    for ev in events {
        let zones = EventZone::query()
            .filter(EventZone::event_id.eq(ev.id.clone()))
            .order_by(EventZone::price)
            .get()
            .await?;

        let base_price = ev.ticket_price.to_string().parse::<f64>().unwrap_or_default();
        let (min_zone_price, max_zone_price) = if zones.is_empty() {
            (base_price, base_price)
        } else {
            let mut min_p = f64::MAX;
            let mut max_p = 0.0_f64;
            for z in &zones {
                let p = z.price.to_string().parse::<f64>().unwrap_or_default();
                if p < min_p {
                    min_p = p;
                }
                if p > max_p {
                    max_p = p;
                }
            }
            (min_p, max_p)
        };

        cards.push(LandingEventCard {
            id: ev.id,
            public_code: ev.public_code,
            slug: ev.slug,
            title: ev.title,
            description: ev.description,
            category: ev.category,
            event_type: ev.event_type,
            age_restriction: ev.age_restriction,
            min_age: ev.min_age,
            max_age: ev.max_age,
            banner_url: ev.banner_url,
            starts_at: ev.starts_at.to_string(),
            city: ev.city,
            venue_name: ev.venue_name,
            location: ev.location,
            seating_mode: ev.seating_mode,
            price: base_price,
            min_zone_price,
            max_zone_price,
            zones_count: zones.len(),
            capacity: ev.capacity,
            registrations_count: ev.registrations_count,
        });
    }

    Ok((cards, categories))
}

async fn render_welcome(request: &Request, forced_locale: Option<&str>) -> laravel::Result<Page> {
    if let Some(loc) = forced_locale {
        if let Ok(session) = request.session() {
            session.put("locale", loc.to_owned());
        }
    }
    let active_locale = forced_locale
        .map(str::to_owned)
        .or_else(|| {
            request
                .session()
                .ok()
                .and_then(|s| s.get::<String>("locale"))
                .filter(|l| matches!(l.as_str(), "en" | "id" | "ms" | "th" | "ja" | "ko"))
        })
        .unwrap_or_else(|| "id".to_owned());

    let (cards, categories) = fetch_landing_data().await?;

    Ok(inertia::render(
        "Welcome",
        props! { events => cards, categories, locale => active_locale },
    ))
}

pub async fn api_events() -> laravel::Result<Json<Value>> {
    let (events, categories) = fetch_landing_data().await?;
    Ok(Json(json!({
        "success": true,
        "events": events,
        "categories": categories,
    })))
}

pub async fn show(request: Request) -> laravel::Result<Page> {
    render_welcome(&request, None).await
}

pub async fn show_locale(request: Request) -> laravel::Result<Page> {
    let path = request.uri().path().trim_matches('/');
    let loc = match path {
        "en" | "id" | "ms" | "th" | "ja" | "ko" => Some(path),
        _ => None,
    };
    render_welcome(&request, loc).await
}

pub async fn set_locale(Params(locale): Params<String>, request: Request) -> laravel::Result<Redirect> {
    let normalized = locale.trim().to_ascii_lowercase();
    let valid = matches!(normalized.as_str(), "en" | "id" | "ms" | "th" | "ja" | "ko");
    if valid {
        if let Ok(session) = request.session() {
            session.put("locale", normalized.clone());
        }
        return Ok(Redirect::to(format!("/{normalized}")));
    }
    Ok(Redirect::to("/"))
}

pub async fn sitemap_events() -> laravel::Result<Response> {
    let events = Event::query()
        .filter(Event::status.eq("published") & Event::visibility.eq("public"))
        .order_by(Event::updated_at.desc())
        .limit(500)
        .get()
        .await?;

    let base_url = laravel::config().app.url.trim_end_matches('/').to_owned();
    let mut urls = String::new();
    for ev in events {
        urls.push_str(&format!(
            "<url><loc>{base_url}/events/{}/{}</loc><lastmod>{}</lastmod></url>",
            ev.public_code, ev.slug, ev.updated_at
        ));
    }
    let xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>"#
    );
    Ok(Response::new(xml).with_headers([("Content-Type", "application/xml; charset=UTF-8")]))
}
