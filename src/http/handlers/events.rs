use laravel::auth::Authenticated;
use laravel::db;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::mail;
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::http::handlers::{event_access, event_payments};
use crate::mail::EventPaymentLinkMail;
use crate::models::{Event, EventPolicy, EventRegistration, EventZone, User, UserKyc};
use crate::services::midtrans::{
    confirm_paid_registration, create_snap_transaction, fail_pending_registration, format_rupiah,
};

pub const EVENT_CATEGORIES: [&str; 20] = [
    "Agama & Spiritualitas",
    "Aktivitas Sekolah & Kampus",
    "Bisnis & Keuangan",
    "Fashion & Kecantikan",
    "Hobi & Gaya Hidup",
    "Keluarga & Anak",
    "Kesehatan & Kebugaran",
    "Komedi & Pertunjukan",
    "Lingkungan & Keberlanjutan",
    "Makanan & Minuman",
    "Media & Hiburan",
    "Musik",
    "Olahraga & Kebugaran",
    "Otomotif",
    "Pendidikan",
    "Pengembangan Diri",
    "Perjalanan & Alam Terbuka",
    "Sains & Teknologi",
    "Seni & Budaya",
    "Sosial & Politik",
];

#[derive(Serialize)]
pub struct AgeOption {
    pub value: &'static str,
    pub label: &'static str,
    pub default_min_age: Option<i32>,
}

pub fn age_restriction_options() -> Vec<AgeOption> {
    vec![
        AgeOption {
            value: "all",
            label: "Semua Umur (SU)",
            default_min_age: None,
        },
        AgeOption {
            value: "kids",
            label: "Anak & Keluarga",
            default_min_age: None,
        },
        AgeOption {
            value: "13+",
            label: "13+ Tahun (Remaja)",
            default_min_age: Some(13),
        },
        AgeOption {
            value: "17+",
            label: "17+ Tahun",
            default_min_age: Some(17),
        },
        AgeOption {
            value: "18+",
            label: "18+ Tahun (Dewasa)",
            default_min_age: Some(18),
        },
        AgeOption {
            value: "21+",
            label: "21+ Tahun",
            default_min_age: Some(21),
        },
        AgeOption {
            value: "custom",
            label: "Custom (Tentukan Min/Max)",
            default_min_age: None,
        },
    ]
}

#[derive(Deserialize, Serialize, Clone)]
pub struct ZoneInput {
    pub id: Option<i64>,
    pub name: String,
    pub seating_type: Option<String>,
    pub price: Option<f64>,
    pub capacity: Option<i32>,
    pub seat_prefix: Option<String>,
    pub seat_start: Option<i32>,
    pub bib_prefix: Option<String>,
    pub description: Option<String>,
    pub badge_color: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct EventFormInput {
    #[validate(required, min_length(3), max_length(150))]
    pub title: String,
    #[validate(max_length(255))]
    pub tagline: Option<String>,
    #[validate(max_length(5000))]
    pub description: Option<String>,
    #[validate(required, max_length(100))]
    pub category: String,
    #[validate(required)]
    pub event_type: String,
    pub age_restriction: Option<String>,
    pub min_age: Option<i32>,
    pub max_age: Option<i32>,
    pub require_id_verification: Option<bool>,
    pub seating_mode: Option<String>,
    #[validate(required)]
    pub starts_at: Timestamp,
    pub ends_at: Option<Timestamp>,
    pub sales_starts_at: Option<Timestamp>,
    pub sales_ends_at: Option<Timestamp>,
    #[validate(max_length(150))]
    pub venue_name: Option<String>,
    #[validate(max_length(100))]
    pub city: Option<String>,
    #[validate(max_length(255))]
    pub location: Option<String>,
    #[validate(max_length(500))]
    pub maps_url: Option<String>,
    #[validate(max_length(500))]
    pub meeting_url: Option<String>,
    #[validate(max_length(120))]
    pub organizer_name: Option<String>,
    #[validate(max_length(120))]
    pub organizer_contact: Option<String>,
    #[validate(max_length(500))]
    pub banner_url: Option<String>,
    #[validate(max_length(100))]
    pub dress_code: Option<String>,
    #[validate(max_length(5000))]
    pub terms_conditions: Option<String>,
    #[validate(max_length(255))]
    pub tags: Option<String>,
    pub price: Option<f64>,
    pub capacity: Option<i32>,
    #[validate(min_value(1), max_value(20))]
    pub max_tickets_per_order: Option<i32>,
    pub is_refundable: Option<bool>,
    pub status: Option<String>,
    pub visibility: Option<String>,
    pub bib_enabled: Option<bool>,
    #[validate(max_length(16))]
    pub bib_prefix: Option<String>,
    #[validate(min_value(1), max_value(1_000_000))]
    pub bib_start: Option<i32>,
    #[validate(min_value(1), max_value(8))]
    pub bib_digits: Option<i32>,
    #[validate(max_length(10000))]
    pub zones_json: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UploadBannerForm {
    #[validate(required, image, mimes("jpg", "jpeg", "png", "webp"), max_kilobytes(4096))]
    pub banner: UploadedFile,
}

#[laravel::input]
#[validate(anyone)]
pub struct RegistrationForm {
    #[validate(required, min_length(2), max_length(100))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(150))]
    pub email: String,
    #[validate(max_length(30))]
    pub phone: Option<String>,
    #[validate(min_value(0), max_value(120))]
    pub attendee_age: Option<i32>,
    pub zone_id: Option<i64>,
    #[validate(min_value(1), max_value(20))]
    pub quantity: Option<i32>,
    pub agree_age: Option<bool>,
    #[validate(max_length(500))]
    pub notes: Option<String>,
}

#[laravel::query]
pub struct EventsIndexQuery {
    #[default]
    pub category: String,
    #[default]
    pub search: String,
}

#[laravel::query]
pub struct ShowEventQuery {
    #[default]
    pub new_order: String,
}

#[laravel::query]
pub struct AttendeesQuery {
    #[default]
    pub export: String,
    #[default]
    pub status: String,
}

async fn has_approved_kyc(user: &User) -> laravel::Result<bool> {
    if user.role == "superadmin" {
        return Ok(true);
    }
    Ok(UserKyc::query()
        .filter(UserKyc::user_id.eq(user.id) & UserKyc::status.eq("approved"))
        .first()
        .await?
        .is_some())
}

fn format_age_label(event: &Event) -> String {
    match event.age_restriction.as_str() {
        "kids" => "Anak & Keluarga".to_owned(),
        "13+" => "13+ Tahun".to_owned(),
        "17+" => "17+ Tahun".to_owned(),
        "18+" => "18+ Tahun".to_owned(),
        "21+" => "21+ Tahun".to_owned(),
        "custom" => match (event.min_age, event.max_age) {
            (Some(min), Some(max)) => format!("{min}–{max} Tahun"),
            (Some(min), None) => format!("{min}+ Tahun"),
            (None, Some(max)) => format!("Maks {max} Tahun"),
            _ => "Semua Umur".to_owned(),
        },
        _ => "Semua Umur (SU)".to_owned(),
    }
}

fn parse_zones(raw: Option<&str>) -> Vec<ZoneInput> {
    raw.map(str::trim)
        .filter(|s| !s.is_empty())
        .and_then(|s| serde_json::from_str::<Vec<ZoneInput>>(s).ok())
        .unwrap_or_default()
        .into_iter()
        .filter(|z| !z.name.trim().is_empty())
        .collect()
}

fn sanitize_decimal_str(val: f64) -> String {
    let clamped = if val.is_finite() && val >= 0.0 { val } else { 0.0 };
    format!("{:.2}", clamped)
}

fn code_list(raw: Option<&str>) -> Vec<String> {
    raw.and_then(|value| serde_json::from_str::<Vec<String>>(value).ok())
        .unwrap_or_default()
}

fn is_http_url(value: &str) -> bool {
    value
        .trim()
        .get(..7)
        .is_some_and(|prefix| prefix.eq_ignore_ascii_case("http://"))
        || value
            .trim()
            .get(..8)
            .is_some_and(|prefix| prefix.eq_ignore_ascii_case("https://"))
}

fn validate_event_form(form: &EventFormInput) -> laravel::Result<()> {
    if !EVENT_CATEGORIES.contains(&form.category.as_str()) {
        invalid!(category => "Kategori event tidak valid.");
    }
    if !matches!(form.event_type.as_str(), "online" | "offline" | "hybrid") {
        invalid!(event_type => "Tipe event harus online, offline, atau hybrid.");
    }
    if matches!(form.event_type.as_str(), "offline" | "hybrid")
        && form.location.as_deref().map(str::trim).unwrap_or("").is_empty()
        && form.venue_name.as_deref().map(str::trim).unwrap_or("").is_empty()
    {
        invalid!(location => "Lokasi atau nama venue wajib diisi untuk event offline/hybrid.");
    }
    if let Some(ends_at) = form.ends_at {
        if ends_at < form.starts_at {
            invalid!(ends_at => "Waktu selesai harus setelah atau sama dengan waktu mulai.");
        }
    }
    if let (Some(sales_starts), Some(sales_ends)) = (form.sales_starts_at, form.sales_ends_at) {
        if sales_ends < sales_starts {
            invalid!(sales_ends_at => "Waktu tutup penjualan harus setelah waktu buka penjualan.");
        }
    }
    if form.age_restriction.as_deref() == Some("custom") {
        if let (Some(min_age), Some(max_age)) = (form.min_age, form.max_age) {
            if max_age < min_age {
                invalid!(max_age => "Usia maksimal harus lebih besar atau sama dengan usia minimal.");
            }
        }
    }
    if form.min_age.is_some_and(|age| !(0..=120).contains(&age))
        || form.max_age.is_some_and(|age| !(0..=120).contains(&age))
    {
        return Err(laravel::abort(422));
    }

    for value in [form.maps_url.as_deref(), form.meeting_url.as_deref()]
        .into_iter()
        .flatten()
        .filter(|value| !value.trim().is_empty())
    {
        if !is_http_url(value) {
            return Err(laravel::abort(422));
        }
    }

    if let Some(banner) = form.banner_url.as_deref().filter(|value| !value.trim().is_empty()) {
        let path = banner.trim();
        if !is_http_url(path) && !path.starts_with("/storage/") {
            return Err(laravel::abort(422));
        }
    }

    if form
        .price
        .is_some_and(|price| !price.is_finite() || price.fract() != 0.0 || !(0.0..=1_000_000_000.0).contains(&price))
    {
        return Err(laravel::abort(422));
    }
    if form
        .capacity
        .is_some_and(|capacity| !(1..=1_000_000).contains(&capacity))
    {
        return Err(laravel::abort(422));
    }

    if let Some(raw) = form.zones_json.as_deref().filter(|raw| !raw.trim().is_empty()) {
        let zones: Vec<ZoneInput> = serde_json::from_str(raw).map_err(|_| laravel::abort(422))?;
        if zones.len() > 100 || zones.iter().any(|zone| zone.name.trim().is_empty()) {
            return Err(laravel::abort(422));
        }
    }

    if form
        .bib_prefix
        .as_deref()
        .map(str::trim)
        .filter(|prefix| !prefix.is_empty())
        .is_some_and(|prefix| !is_bib_prefix(prefix))
    {
        return Err(laravel::abort(422));
    }

    let zones = parse_zones(form.zones_json.as_deref());
    if zones.len() > 100
        || zones.iter().any(|zone| {
            zone.name.trim().len() > 80
                || zone
                    .description
                    .as_deref()
                    .is_some_and(|description| description.len() > 500)
                || zone.seat_prefix.as_deref().is_some_and(|prefix| {
                    prefix.len() > 16
                        || !prefix
                            .chars()
                            .all(|character| character.is_ascii_alphanumeric() || character == '-')
                })
                || zone
                    .bib_prefix
                    .as_deref()
                    .map(str::trim)
                    .filter(|prefix| !prefix.is_empty())
                    .is_some_and(|prefix| prefix.len() > 16 || !is_bib_prefix(prefix))
                || zone.seat_start.is_some_and(|seat| !(1..=1_000_000).contains(&seat))
                || zone.badge_color.as_deref().is_some_and(|color| !is_hex_color(color))
                || zone.price.is_some_and(|price| {
                    !price.is_finite() || price.fract() != 0.0 || !(0.0..=1_000_000_000.0).contains(&price)
                })
                || zone
                    .capacity
                    .is_some_and(|capacity| !(1..=1_000_000).contains(&capacity))
        })
    {
        return Err(laravel::abort(422));
    }

    Ok(())
}

fn total_zone_capacity(zones: &[ZoneInput]) -> laravel::Result<Option<i32>> {
    let total = zones
        .iter()
        .filter_map(|zone| zone.capacity)
        .try_fold(0_i32, |sum, capacity| sum.checked_add(capacity))
        .ok_or_else(|| laravel::abort(422))?;
    Ok((total > 0).then_some(total))
}

fn is_hex_color(value: &str) -> bool {
    let Some(hex) = value.strip_prefix('#') else {
        return false;
    };
    hex.len() == 6 && hex::decode(hex).is_ok()
}

fn is_bib_prefix(value: &str) -> bool {
    value
        .chars()
        .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
}

fn slugify(title: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in title.chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    let trimmed = out.trim_matches('-').to_owned();
    if trimmed.is_empty() {
        "event".to_owned()
    } else {
        trimmed
    }
}

async fn unique_slug(title: &str) -> laravel::Result<String> {
    let base = slugify(title);
    let mut candidate = base.clone();
    let mut counter = 1_u32;
    while Event::query()
        .filter(Event::slug.eq(candidate.clone()))
        .first()
        .await?
        .is_some()
    {
        candidate = format!("{base}-{counter}");
        counter += 1;
    }
    Ok(candidate)
}

pub(crate) fn ts_is_before_now(ts: &Timestamp) -> bool {
    // Compare UTC epoch seconds or serialized RFC3339 strings safely via ZonedDateTime timestamp
    ts <= &laravel::now().timestamp()
}

fn ts_is_after_now(ts: &Timestamp) -> bool {
    ts >= &laravel::now().timestamp()
}

fn pending_session_key(event_id: i64) -> String {
    format!("pending_event_order_{event_id}")
}

async fn reserve_event_registration(
    event_id: i64,
    form: &RegistrationForm,
    quantity: i32,
) -> laravel::Result<Result<EventRegistration, String>> {
    db::transaction(async |_| {
        let mut event = Event::query()
            .filter(Event::id.eq(event_id))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;

        if event.status != "published"
            || event.sales_starts_at.as_ref().is_some_and(ts_is_after_now)
            || event.sales_ends_at.as_ref().is_some_and(ts_is_before_now)
        {
            return Ok(Err("Penjualan tiket event ini sedang ditutup.".to_owned()));
        }

        if !matches!(event.age_restriction.as_str(), "all" | "kids") {
            let minimum_age = event.min_age.unwrap_or(match event.age_restriction.as_str() {
                "13+" => 13,
                "17+" => 17,
                "18+" => 18,
                "21+" => 21,
                _ => 0,
            });
            match form.attendee_age {
                Some(age) if minimum_age > 0 && age < minimum_age => {
                    return Ok(Err(format!("Usia peserta minimal {minimum_age} tahun untuk mengikuti event ini.")));
                }
                Some(age) if event.max_age.is_some_and(|maximum_age| age > maximum_age) => {
                    return Ok(Err(format!(
                        "Usia peserta maksimal {} tahun untuk mengikuti event ini.",
                        event.max_age.unwrap_or_default()
                    )));
                }
                None if !form.agree_age.unwrap_or(false) => {
                    return Ok(Err(
                        "Harap isi usia peserta atau konfirmasi pemenuhan batas usia event ini.".to_owned(),
                    ));
                }
                _ => {}
            }
        }

        if let Some(existing) = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(event.id) & EventRegistration::email.eq(form.email.clone()))
            .lock_for_update()
            .first()
            .await?
        {
            if existing.status == "confirmed"
                || matches!(existing.payment_status.as_str(), "paid" | "free")
            {
                return Ok(Err("Email ini sudah terdaftar dan memiliki e-ticket aktif untuk event ini.".to_owned()));
            }
            if existing.payment_status == "pending" {
                return Ok(Err(
                    "Pendaftaran Anda masih memiliki pembayaran tertunda. Gunakan tautan pembayaran yang dikirim ke email.".to_owned(),
                ));
            }
            existing.delete().await?;
        }

        let mut zones = EventZone::query()
            .filter(EventZone::event_id.eq(event.id) & EventZone::is_active.eq(true))
            .order_by(EventZone::price)
            .lock_for_update()
            .get()
            .await?;
        let mut selected_zone = if zones.is_empty() {
            if form.zone_id.is_some() {
                return Ok(Err("Zona yang dipilih tidak tersedia.".to_owned()));
            }
            None
        } else {
            let index = match form.zone_id {
                Some(zone_id) => zones.iter().position(|zone| zone.id == zone_id),
                None => Some(0),
            };
            let Some(index) = index else {
                return Ok(Err("Zona yang dipilih tidak tersedia.".to_owned()));
            };
            Some(zones.remove(index))
        };

        let event_total = i64::from(event.registrations_count)
            + i64::from(event.reserved_count)
            + i64::from(quantity);
        if event.capacity.is_some_and(|capacity| event_total > i64::from(capacity)) {
            return Ok(Err("Kuota event sudah penuh.".to_owned()));
        }

        if let Some(zone) = selected_zone.as_mut() {
            let zone_total = i64::from(zone.registered_count)
                + i64::from(zone.reserved_count)
                + i64::from(quantity);
            if zone.capacity.is_some_and(|capacity| zone_total > i64::from(capacity)) {
                return Ok(Err(format!("Kuota zona {} tidak mencukupi.", zone.name)));
            }
            let Some(reserved_count) = zone.reserved_count.checked_add(quantity) else {
                return Err(laravel::abort(422));
            };
            update!(zone {
                reserved_count
            })
            .await?;
        }

        let Some(reserved_count) = event.reserved_count.checked_add(quantity) else {
            return Err(laravel::abort(422));
        };
        update!(event {
            reserved_count
        })
        .await?;

        let unit_price = selected_zone
            .as_ref()
            .map(|zone| zone.price.clone())
            .unwrap_or_else(|| event.ticket_price.clone());
        let total_value = unit_price.to_string().parse::<f64>().unwrap_or_default() * f64::from(quantity);
        if !total_value.is_finite() || total_value < 0.0 || (total_value > 0.0 && total_value.round() < 1.0) {
            return Err(laravel::abort(422));
        }
        let total_amount: Decimal = sanitize_decimal_str(total_value).parse().unwrap_or_default();
        let free = total_value.round() <= 0.0;
        let order_id = (!free).then(|| {
            format!(
                "EVTPAY-{}-{}",
                event.id,
                &laravel::str::uuid().to_string().replace('-', "")[..8].to_ascii_uppercase()
            )
        });
        let ticket_code = format!(
            "TKT-{}",
            &laravel::str::uuid().to_string().replace('-', "")[..10].to_ascii_uppercase()
        );

        let registration = create!(EventRegistration {
            event_id: event.id,
            event_zone_id: selected_zone.as_ref().map(|zone| zone.id),
            zone_name: selected_zone.as_ref().map(|zone| zone.name.clone()),
            name: form.name.clone(),
            email: form.email.clone(),
            phone: form.phone.clone(),
            attendee_age: form.attendee_age,
            ticket_code,
            quantity,
            unit_price,
            total_amount,
            status: "pending",
            payment_status: "pending",
            payment_type: Some(if free { "free" } else { "snap" }.to_owned()),
            order_id,
            notes: form.notes.clone(),
        })
        .await?;

        Ok(Ok(registration))
    })
    .await
}

pub async fn index(Query(query): Query<EventsIndexQuery>) -> laravel::Result<Page> {
    let mut builder = Event::query()
        .filter(Event::status.eq("published") & Event::visibility.eq("public"))
        .order_by(Event::starts_at);
    if !query.category.trim().is_empty() && query.category != "all" {
        builder = builder.filter(Event::category.eq(query.category.trim().to_owned()));
    }
    let all = builder.limit(100).get().await?;
    let term = query.search.trim().to_ascii_lowercase();
    let events: Vec<Event> = if term.is_empty() {
        all
    } else {
        all.into_iter()
            .filter(|e| {
                e.title.to_ascii_lowercase().contains(&term)
                    || e.city
                        .as_deref()
                        .unwrap_or_default()
                        .to_ascii_lowercase()
                        .contains(&term)
                    || e.category.to_ascii_lowercase().contains(&term)
            })
            .collect()
    };

    let mut zones_map = serde_json::Map::new();
    for ev in &events {
        let zones = EventZone::query()
            .filter(EventZone::event_id.eq(ev.id) & EventZone::is_active.eq(true))
            .order_by(EventZone::price)
            .get()
            .await?;
        zones_map.insert(ev.id.to_string(), serde_json::to_value(zones)?);
    }

    Ok(inertia::render(
        "Events/Index",
        props! {
            events,
            zones_map => serde_json::Value::Object(zones_map),
            categories => EVENT_CATEGORIES.to_vec(),
            selected_category => query.category,
            search => query.search,
        },
    ))
}

pub async fn my_events(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let mut events = Event::query()
        .filter(Event::user_id.eq(user.id))
        .order_by(Event::created_at.desc())
        .get()
        .await?;
    let mut event_roles = serde_json::Map::new();
    for event in &events {
        event_roles.insert(event.id.to_string(), json!("owner"));
    }
    let memberships = crate::models::EventMember::query()
        .filter(crate::models::EventMember::user_id.eq(user.id))
        .get()
        .await?;
    for membership in memberships {
        if event_roles.contains_key(&membership.event_id.to_string()) {
            continue;
        }
        if let Some(event) = Event::find(membership.event_id).await? {
            event_roles.insert(event.id.to_string(), json!(membership.role));
            events.push(event);
        }
    }
    let kyc_approved = has_approved_kyc(&user).await?;

    let mut total_revenue: f64 = 0.0;
    let mut total_confirmed: i64 = 0;
    let mut event_stats = serde_json::Map::new();
    let mut recent_registrations: Vec<serde_json::Value> = Vec::new();

    for ev in &events {
        if !matches!(
            event_roles.get(&ev.id.to_string()).and_then(|role| role.as_str()),
            Some("owner" | event_access::EVENT_MANAGER)
        ) {
            event_stats.insert(ev.id.to_string(), json!({ "revenue": 0, "confirmed_count": 0 }));
            continue;
        }
        let all_regs = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(ev.id))
            .order_by(EventRegistration::created_at.desc())
            .get()
            .await?;
        for reg in all_regs {
            recent_registrations.push(json!({
                "id": reg.id,
                "event_title": ev.title,
                "event_slug": ev.slug,
                "name": reg.name,
                "email": reg.email,
                "phone": reg.phone,
                "zone_name": reg.zone_name,
                "seat_numbers": reg.seat_numbers,
                "quantity": reg.quantity,
                "total_amount": reg.total_amount.to_string().parse::<f64>().unwrap_or_default(),
                "ticket_code": reg.ticket_code,
                "status": reg.status,
                "created_at": reg.created_at.to_string(),
            }));
        }
        let regs = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(ev.id) & EventRegistration::status.eq("confirmed"))
            .get()
            .await?;
        let rev: f64 = regs
            .iter()
            .map(|r| r.total_amount.to_string().parse::<f64>().unwrap_or_default())
            .sum();
        let attendees_qty: i64 = regs.iter().map(|r| i64::from(r.quantity.max(1))).sum();
        total_revenue += rev;
        total_confirmed += attendees_qty;
        event_stats.insert(
            ev.id.to_string(),
            json!({
                "revenue": rev,
                "confirmed_count": attendees_qty,
            }),
        );
    }
    recent_registrations.sort_by(|a, b| b["created_at"].as_str().cmp(&a["created_at"].as_str()));
    recent_registrations.truncate(30);
    let events = events
        .iter()
        .map(|event| {
            let role = event_roles.get(&event.id.to_string()).and_then(|role| role.as_str());
            if matches!(role, Some("owner" | event_access::EVENT_MANAGER)) {
                json!(event)
            } else {
                json!({
                    "id": event.id,
                    "slug": event.slug,
                    "title": event.title,
                    "category": event.category,
                    "event_type": event.event_type,
                    "age_restriction": event.age_restriction,
                    "min_age": event.min_age,
                    "max_age": event.max_age,
                    "starts_at": event.starts_at,
                    "status": event.status,
                    "ticket_price": null,
                    "capacity": null,
                    "registrations_count": 0,
                })
            }
        })
        .collect::<Vec<_>>();

    Ok(inertia::render(
        "Events/Manage",
        props! {
            events,
            kyc_approved,
            total_revenue,
            total_confirmed,
            event_stats => serde_json::Value::Object(event_stats),
            event_roles => serde_json::Value::Object(event_roles),
            recent_registrations,
        },
    ))
}

pub async fn create_page(Authenticated(user): Authenticated<User>) -> laravel::Result<Response> {
    if !has_approved_kyc(&user).await? {
        inertia::flash(
            "error",
            "Verifikasi KYC Anda harus disetujui terlebih dahulu sebelum dapat membuat event.",
        )?;
        return Ok(Redirect::to("/kyc").into_response());
    }
    Ok(inertia::render(
        "Events/Form",
        props! {
            mode => "create",
            categories => EVENT_CATEGORIES.to_vec(),
            age_restrictions => age_restriction_options(),
            organizer_default => user.creator.clone().unwrap_or(user.name),
        },
    )
    .into_response())
}

pub async fn upload_banner(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<UploadBannerForm>,
) -> laravel::Result<Json<serde_json::Value>> {
    if !has_approved_kyc(&user).await? {
        return Err(laravel::abort(403));
    }
    let dir = format!("event-banners/{}", user.id);
    let path = form.banner.store(&dir).disk("public").await?;
    Ok(Json(json!({
        "success": true,
        "path": path,
        "url": format!("/storage/{path}"),
    })))
}

pub async fn store_event(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<EventFormInput>,
) -> laravel::Result<Redirect> {
    validate_event_form(&form)?;
    if !has_approved_kyc(&user).await? {
        inertia::flash("error", "Verifikasi KYC diperlukan untuk membuat event.")?;
        return Ok(Redirect::to("/kyc"));
    }

    let zones = parse_zones(form.zones_json.as_deref());
    let slug = unique_slug(&form.title).await?;
    let age_restriction = form
        .age_restriction
        .as_deref()
        .filter(|v| matches!(*v, "all" | "kids" | "13+" | "17+" | "18+" | "21+" | "custom"))
        .unwrap_or("all")
        .to_owned();
    let min_age = match age_restriction.as_str() {
        "13+" => Some(13),
        "17+" => Some(17),
        "18+" => Some(18),
        "21+" => Some(21),
        "custom" => form.min_age,
        _ => None,
    };
    let max_age = if age_restriction == "custom" {
        form.max_age
    } else {
        None
    };

    let effective_price = if let Some(min_zone) = zones
        .iter()
        .filter_map(|z| z.price)
        .filter(|p| *p >= 0.0)
        .reduce(f64::min)
    {
        min_zone
    } else {
        form.price.unwrap_or(0.0).max(0.0)
    };
    let price_dec: Decimal = sanitize_decimal_str(effective_price).parse().unwrap_or_default();

    let zone_capacity_sum = total_zone_capacity(&zones)?;
    let total_capacity = if !zones.is_empty() && zones.iter().all(|zone| zone.capacity.is_some()) {
        zone_capacity_sum
    } else {
        form.capacity.filter(|c| *c > 0)
    };

    let seating_mode = form
        .seating_mode
        .as_deref()
        .filter(|v| matches!(*v, "general" | "numbered" | "zoned" | "mixed"))
        .unwrap_or(if !zones.is_empty() { "zoned" } else { "general" })
        .to_owned();
    let status = form
        .status
        .as_deref()
        .filter(|s| matches!(*s, "published" | "draft"))
        .unwrap_or("published")
        .to_owned();
    let visibility = form
        .visibility
        .as_deref()
        .filter(|v| matches!(*v, "public" | "unlisted"))
        .unwrap_or("public")
        .to_owned();

    let tagline = form.tagline.unwrap_or_default();
    let is_free = effective_price <= 0.0;
    let bib_enabled = form.bib_enabled.unwrap_or(false);
    let bib_prefix = form
        .bib_prefix
        .as_deref()
        .map(str::trim)
        .filter(|prefix| !prefix.is_empty())
        .map(str::to_owned);
    let bib_start = form.bib_start.unwrap_or(1).clamp(1, 1_000_000);
    let bib_digits = form.bib_digits.unwrap_or(4).clamp(1, 8);
    let max_tickets_per_order = if bib_enabled {
        1
    } else {
        form.max_tickets_per_order.unwrap_or(5).clamp(1, 20)
    };

    db::transaction(async |_| {
        let created = create!(Event {
            user_id: user.id,
            title: form.title,
            slug,
            tagline,
            description: form.description,
            category: form.category,
            event_type: form.event_type,
            age_restriction,
            min_age,
            max_age,
            require_id_verification: form.require_id_verification.unwrap_or(false),
            seating_mode,
            starts_at: form.starts_at,
            ends_at: form.ends_at,
            sales_starts_at: form.sales_starts_at,
            sales_ends_at: form.sales_ends_at,
            venue_name: form.venue_name,
            city: form.city,
            location: form.location,
            maps_url: form.maps_url,
            meeting_url: form.meeting_url,
            organizer_name: form.organizer_name,
            organizer_contact: form.organizer_contact,
            banner_url: form.banner_url,
            dress_code: form.dress_code,
            terms_conditions: form.terms_conditions,
            tags: form.tags,
            is_free,
            ticket_price: price_dec,
            capacity: total_capacity,
            max_tickets_per_order,
            is_refundable: form.is_refundable.unwrap_or(false),
            status,
            visibility,
            bib_enabled,
            bib_prefix,
            bib_start,
            bib_digits,
        })
        .await?;

        for z in zones {
            let z_price: Decimal = sanitize_decimal_str(z.price.unwrap_or(0.0)).parse().unwrap_or_default();
            let z_seating = z
                .seating_type
                .as_deref()
                .filter(|v| matches!(*v, "free" | "numbered" | "standing"))
                .unwrap_or("free")
                .to_owned();
            let badge_color = z
                .badge_color
                .as_deref()
                .map(str::trim)
                .filter(|c| !c.is_empty())
                .unwrap_or("#E11D48")
                .to_owned();
            create!(EventZone {
                event_id: created.id,
                name: z.name.trim().to_owned(),
                seating_type: z_seating,
                price: z_price,
                capacity: z.capacity.filter(|c| *c > 0),
                seat_prefix: z.seat_prefix.filter(|p| !p.trim().is_empty()),
                seat_start: z.seat_start.unwrap_or(1).max(1),
                bib_prefix: z.bib_prefix.map(|p| p.trim().to_owned()).filter(|p| !p.is_empty()),
                description: z.description.filter(|d| !d.trim().is_empty()),
                badge_color,
            })
            .await?;
        }
        Ok(())
    })
    .await?;

    inertia::flash("status", "Event berhasil dipublikasikan.")?;
    Ok(Redirect::to("/events/my-events"))
}

pub async fn edit_page(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Page> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    event_access::authorize_event_edit(&event, &user).await?;
    let zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id) & EventZone::is_active.eq(true))
        .order_by(EventZone::id)
        .get()
        .await?;

    Ok(inertia::render(
        "Events/Form",
        props! {
            mode => "edit",
            event,
            zones,
            categories => EVENT_CATEGORIES.to_vec(),
            age_restrictions => age_restriction_options(),
        },
    ))
}

pub async fn update_event(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<EventFormInput>,
) -> laravel::Result<Redirect> {
    validate_event_form(&form)?;
    let mut event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    event_access::authorize_event_edit(&event, &user).await?;

    let zones = parse_zones(form.zones_json.as_deref());
    let age_restriction = form
        .age_restriction
        .as_deref()
        .filter(|v| matches!(*v, "all" | "kids" | "13+" | "17+" | "18+" | "21+" | "custom"))
        .unwrap_or("all")
        .to_owned();
    let min_age = match age_restriction.as_str() {
        "13+" => Some(13),
        "17+" => Some(17),
        "18+" => Some(18),
        "21+" => Some(21),
        "custom" => form.min_age,
        _ => None,
    };
    let max_age = if age_restriction == "custom" {
        form.max_age
    } else {
        None
    };

    let effective_price = if let Some(min_zone) = zones
        .iter()
        .filter_map(|z| z.price)
        .filter(|p| *p >= 0.0)
        .reduce(f64::min)
    {
        min_zone
    } else {
        form.price.unwrap_or(0.0).max(0.0)
    };
    let price_dec: Decimal = sanitize_decimal_str(effective_price).parse().unwrap_or_default();
    let zone_capacity_sum = total_zone_capacity(&zones)?;
    let total_capacity = if !zones.is_empty() && zones.iter().all(|zone| zone.capacity.is_some()) {
        zone_capacity_sum
    } else {
        form.capacity.filter(|c| *c > 0)
    };

    let seating_mode = form
        .seating_mode
        .as_deref()
        .filter(|v| matches!(*v, "general" | "numbered" | "zoned" | "mixed"))
        .unwrap_or(if !zones.is_empty() { "zoned" } else { "general" })
        .to_owned();
    let status = form
        .status
        .as_deref()
        .filter(|s| matches!(*s, "published" | "draft" | "closed"))
        .unwrap_or(&event.status)
        .to_owned();
    let visibility = form
        .visibility
        .as_deref()
        .filter(|v| matches!(*v, "public" | "unlisted"))
        .unwrap_or(&event.visibility)
        .to_owned();

    let tagline = form.tagline.unwrap_or_else(|| event.tagline.clone());
    let is_free = effective_price <= 0.0;
    let bib_enabled = form.bib_enabled.unwrap_or(event.bib_enabled);
    let bib_prefix = form
        .bib_prefix
        .as_deref()
        .map(str::trim)
        .filter(|prefix| !prefix.is_empty())
        .map(str::to_owned);
    let bib_start = form.bib_start.unwrap_or(event.bib_start).clamp(1, 1_000_000);
    let bib_digits = form.bib_digits.unwrap_or(event.bib_digits).clamp(1, 8);
    let max_tickets_per_order = if bib_enabled {
        1
    } else {
        form.max_tickets_per_order.unwrap_or(5).clamp(1, 20)
    };

    db::transaction(async |_| {
        let event_id = event.id;
        let locked_event = Event::query()
            .filter(Event::id.eq(event_id))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        let seats_in_use = i64::from(locked_event.registrations_count) + i64::from(locked_event.reserved_count);
        if total_capacity.is_some_and(|capacity| i64::from(capacity) < seats_in_use) {
            return Err(laravel::abort(422));
        }

        let existing_zones = EventZone::query()
            .filter(EventZone::event_id.eq(event_id))
            .lock_for_update()
            .get()
            .await?;
        for incoming in &zones {
            if let (Some(id), Some(capacity)) = (incoming.id, incoming.capacity) {
                if let Some(existing) = existing_zones.iter().find(|zone| zone.id == id) {
                    let seats_in_use = i64::from(existing.registered_count) + i64::from(existing.reserved_count);
                    if existing.event_id == event_id && i64::from(capacity) < seats_in_use {
                        return Err(laravel::abort(422));
                    }
                }
            }
        }

        update!(event {
            title: form.title,
            tagline,
            description: form.description,
            category: form.category,
            event_type: form.event_type,
            age_restriction,
            min_age,
            max_age,
            require_id_verification: form.require_id_verification.unwrap_or(false),
            seating_mode,
            starts_at: form.starts_at,
            ends_at: form.ends_at,
            sales_starts_at: form.sales_starts_at,
            sales_ends_at: form.sales_ends_at,
            venue_name: form.venue_name,
            city: form.city,
            location: form.location,
            maps_url: form.maps_url,
            meeting_url: form.meeting_url,
            organizer_name: form.organizer_name,
            organizer_contact: form.organizer_contact,
            banner_url: form.banner_url,
            dress_code: form.dress_code,
            terms_conditions: form.terms_conditions,
            tags: form.tags,
            is_free,
            ticket_price: price_dec,
            capacity: total_capacity,
            max_tickets_per_order,
            is_refundable: form.is_refundable.unwrap_or(false),
            status,
            visibility,
            bib_enabled,
            bib_prefix,
            bib_start,
            bib_digits,
        })
        .await?;

        let incoming_ids: Vec<i64> = zones.iter().filter_map(|z| z.id).collect();
        for mut old in existing_zones {
            if !incoming_ids.contains(&old.id) {
                if old.registered_count == 0 && old.reserved_count == 0 {
                    old.delete().await?;
                } else if old.is_active {
                    update!(old { is_active: false }).await?;
                }
            }
        }

        for z in zones {
            let z_price: Decimal = sanitize_decimal_str(z.price.unwrap_or(0.0)).parse().unwrap_or_default();
            let z_seating = z
                .seating_type
                .as_deref()
                .filter(|v| matches!(*v, "free" | "numbered" | "standing"))
                .unwrap_or("free")
                .to_owned();
            let badge_color = z
                .badge_color
                .as_deref()
                .map(str::trim)
                .filter(|c| !c.is_empty())
                .unwrap_or("#E11D48")
                .to_owned();
            if let Some(id) = z.id {
                if let Some(mut existing) = EventZone::find(id).await? {
                    if existing.event_id == event_id {
                        update!(existing {
                            name: z.name.trim().to_owned(),
                            seating_type: z_seating,
                            price: z_price,
                            capacity: z.capacity.filter(|c| *c > 0),
                            seat_prefix: z.seat_prefix.filter(|p| !p.trim().is_empty()),
                            seat_start: z.seat_start.unwrap_or(1).max(1),
                            bib_prefix: z.bib_prefix.map(|p| p.trim().to_owned()).filter(|p| !p.is_empty()),
                            description: z.description.filter(|d| !d.trim().is_empty()),
                            badge_color,
                            is_active: true,
                        })
                        .await?;
                        continue;
                    }
                }
            }
            create!(EventZone {
                event_id,
                name: z.name.trim().to_owned(),
                seating_type: z_seating,
                price: z_price,
                capacity: z.capacity.filter(|c| *c > 0),
                seat_prefix: z.seat_prefix.filter(|p| !p.trim().is_empty()),
                seat_start: z.seat_start.unwrap_or(1).max(1),
                bib_prefix: z.bib_prefix.map(|p| p.trim().to_owned()).filter(|p| !p.is_empty()),
                description: z.description.filter(|d| !d.trim().is_empty()),
                badge_color,
            })
            .await?;
        }
        Ok(())
    })
    .await?;

    inertia::flash("status", "Perubahan event berhasil disimpan.")?;
    Ok(Redirect::to("/events/my-events"))
}

pub async fn toggle_status(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let mut event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    event_access::authorize_event_edit(&event, &user).await?;
    let next = if event.status == "published" {
        "closed"
    } else {
        "published"
    };
    update!(event { status: next }).await?;
    inertia::flash("status", "Status event diperbarui.")?;
    Ok(Redirect::to("/events/my-events"))
}

pub async fn destroy_event(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    user.authorize(EventPolicy::manage, &event).await?;
    let regs_count = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id))
        .count()
        .await?;
    if regs_count > 0 {
        inertia::flash("error", "Event yang sudah memiliki pendaftar tidak dapat dihapus.")?;
        return Ok(Redirect::to("/events/my-events"));
    }
    event.delete().await?;
    inertia::flash("status", "Event berhasil dihapus.")?;
    Ok(Redirect::to("/events/my-events"))
}

pub async fn show(
    Params(slug): Params<String>,
    Query(query): Query<ShowEventQuery>,
    request: Request,
) -> laravel::Result<Page> {
    let mut event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let auth_user: Option<User> = request.user().await?;
    let is_owner = auth_user.as_ref().is_some_and(|u| u.id == event.user_id);
    let role = if let Some(user) = auth_user.as_ref() {
        event_access::role_for(&event, user).await?
    } else {
        None
    };
    let has_dashboard_access = role.is_some();
    let can_preview = is_owner || role.as_deref() == Some(event_access::EVENT_MANAGER);

    if event.status != "published" && !can_preview {
        return Err(laravel::abort(404));
    }

    if !has_dashboard_access {
        let next_views = event.views_count + 1;
        update!(event {
            views_count: next_views
        })
        .await?;
    }

    let zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id) & EventZone::is_active.eq(true))
        .order_by(EventZone::price)
        .get()
        .await?;

    let creator = User::find(event.user_id).await?;
    let session_key = pending_session_key(event.id);
    if query.new_order == "1" {
        if let Ok(session) = request.session() {
            session.forget(&session_key);
        }
    }

    let pending_order = if let Some(order_id) = request.session().ok().and_then(|s| s.get::<String>(&session_key)) {
        EventRegistration::query()
            .filter(
                EventRegistration::event_id.eq(event.id)
                    & EventRegistration::order_id.eq(order_id)
                    & EventRegistration::payment_status.eq("pending"),
            )
            .first()
            .await?
            .map(|r| {
                let total = r.total_amount.to_string().parse::<f64>().unwrap_or_default();
                json!({
                    "order_id": r.order_id,
                    "name": r.name,
                    "email": r.email,
                    "zone_name": r.zone_name,
                    "quantity": r.quantity,
                    "total_amount": total,
                    "total_formatted": format_rupiah(total.round() as i64),
                })
            })
    } else {
        None
    };

    let sales_not_started = event.sales_starts_at.as_ref().is_some_and(ts_is_after_now);
    let sales_ended = event.sales_ends_at.as_ref().is_some_and(ts_is_before_now);
    let age_label = format_age_label(&event);

    Ok(inertia::render(
        "Events/Show",
        props! {
            event,
            zones,
            creator_name => creator.map(|c| c.creator.unwrap_or(c.name)).unwrap_or_else(|| "Creator".to_owned()),
            is_owner,
            age_label,
            sales_not_started,
            sales_ended,
            pending_order,
        },
    ))
}

pub async fn store_registration(
    Params(slug): Params<String>,
    session: Session,
    Valid(form): Valid<RegistrationForm>,
) -> laravel::Result<Redirect> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let back_url = format!("/events/{}", event.slug);
    let quantity = form.quantity.unwrap_or(1);
    let event_zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id) & EventZone::is_active.eq(true))
        .get()
        .await?;
    let is_running_event = event.bib_enabled
        || [
            event.title.as_str(),
            event.tagline.as_deref().unwrap_or(""),
            event.category.as_str(),
        ]
        .iter()
        .any(|value| {
            let value = value.to_lowercase();
            ["lari", "running", "marathon", "fun run", "5k", "10k", "21k"]
                .iter()
                .any(|keyword| value.contains(keyword))
        })
        || event_zones.iter().any(|zone| {
            let name = zone.name.to_lowercase();
            ["lari", "running", "marathon", "fun run", "5k", "10k", "21k"]
                .iter()
                .any(|keyword| name.contains(keyword))
        });
    if is_running_event && quantity > 1 {
        inertia::flash(
            "error",
            "Event lari hanya menerima 1 tiket per pendaftaran. Silakan daftarkan peserta satu per satu dengan email berbeda.",
        )?;
        return Ok(Redirect::to(&back_url));
    }
    if quantity > event.max_tickets_per_order.max(1) {
        inertia::flash(
            "error",
            format!("Maksimal {} tiket per pesanan.", event.max_tickets_per_order.max(1)),
        )?;
        return Ok(Redirect::to(&back_url));
    }

    if event.status != "published" {
        inertia::flash("error", "Pendaftaran event ini sedang ditutup.")?;
        return Ok(Redirect::to(&back_url));
    }

    if event.sales_starts_at.as_ref().is_some_and(ts_is_after_now) {
        inertia::flash("error", "Penjualan tiket event ini belum dibuka.")?;
        return Ok(Redirect::to(&back_url));
    }
    if event.sales_ends_at.as_ref().is_some_and(ts_is_before_now) {
        inertia::flash("error", "Penjualan tiket event ini telah berakhir.")?;
        return Ok(Redirect::to(&back_url));
    }

    // Age restriction validation
    let age_restricted = !matches!(event.age_restriction.as_str(), "all" | "kids");
    if age_restricted {
        let min_req = event.min_age.unwrap_or(match event.age_restriction.as_str() {
            "13+" => 13,
            "17+" => 17,
            "18+" => 18,
            "21+" => 21,
            _ => 0,
        });
        if let Some(age) = form.attendee_age {
            if min_req > 0 && age < min_req {
                inertia::flash(
                    "error",
                    format!("Usia peserta minimal {min_req} tahun untuk mengikuti event ini."),
                )?;
                return Ok(Redirect::to(&back_url));
            }
            if let Some(max_req) = event.max_age {
                if age > max_req {
                    inertia::flash(
                        "error",
                        format!("Usia peserta maksimal {max_req} tahun untuk mengikuti event ini."),
                    )?;
                    return Ok(Redirect::to(&back_url));
                }
            }
        } else if !form.agree_age.unwrap_or(false) {
            inertia::flash(
                "error",
                "Harap isi usia peserta atau konfirmasi pemenuhan batas usia event ini.",
            )?;
            return Ok(Redirect::to(&back_url));
        }
    }

    let registration = match reserve_event_registration(event.id, &form, quantity).await? {
        Ok(registration) => registration,
        Err(message) => {
            inertia::flash("error", message)?;
            return Ok(Redirect::to(&back_url));
        }
    };
    let total_value = registration.total_amount.to_string().parse::<f64>().unwrap_or_default();
    if total_value <= 0.0 {
        let confirmed = confirm_paid_registration(registration.id, None).await?;
        session.forget(&pending_session_key(event.id));
        let bibs = code_list(confirmed.bib_numbers.as_deref());
        let bib_note = if bibs.is_empty() {
            String::new()
        } else {
            format!(" Nomor BIB Anda: {}.", bibs.join(", "))
        };
        inertia::flash(
            "status",
            format!(
                "Pendaftaran berhasil! Kode e-ticket Anda: {}.{bib_note} Salinan e-ticket dikirim ke email.",
                confirmed.ticket_code
            ),
        )?;
        return Ok(Redirect::to(&back_url));
    }

    let order_id = registration.order_id.clone().ok_or_else(|| laravel::abort(500))?;
    let total_idr = total_value.round() as i64;
    let finish_url = format!(
        "{}/events/{}",
        laravel::config().app.url.trim_end_matches('/'),
        event.slug
    );
    let item_label = match registration.zone_name.as_deref() {
        Some(zone_name) => format!("{} - {} ({}x)", event.title, zone_name, registration.quantity),
        None => format!("{} ({}x)", event.title, registration.quantity),
    };
    let snap = match create_snap_transaction(
        &order_id,
        total_idr,
        &format!("EVT-{}", event.id),
        &item_label,
        &registration.name,
        Some(&registration.email),
        registration.phone.as_deref(),
        Some(&finish_url),
    )
    .await
    {
        Ok(snap) => snap,
        Err(error) => {
            fail_pending_registration(registration.id, "failed", json!({ "reason": "payment_gateway_error" })).await?;
            return Err(error);
        }
    };

    let snap_token = snap["token"].as_str().map(str::to_owned);
    let snap_redirect_url = snap["redirect_url"].as_str().map(str::to_owned);
    if snap_token.is_none() && snap_redirect_url.is_none() {
        fail_pending_registration(registration.id, "failed", json!({ "reason": "empty_gateway_response" })).await?;
        return Err(laravel::abort(502));
    }
    let mut registration = registration;
    update!(registration {
        snap_token,
        snap_redirect_url,
    })
    .await?;

    let signed_payment_url =
        laravel::url::temporary_signed_route(event_payments::show, 24.hours(), (&event.slug, &order_id))?;
    let _ = mail::to(&registration.email)
        .send(EventPaymentLinkMail::from_models(
            &event,
            &registration,
            signed_payment_url,
        ))
        .await;

    session.put(&pending_session_key(event.id), order_id);

    inertia::flash(
        "status",
        "Tautan pembayaran Midtrans Snap telah dikirim ke email Anda. Silakan cek kotak masuk atau folder spam untuk menyelesaikan pembayaran.",
    )?;
    Ok(Redirect::to(&back_url))
}

pub async fn attendees(
    Params(slug): Params<String>,
    Query(query): Query<AttendeesQuery>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Response> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    let role = event_access::authorize_attendees(&event, &user).await?;
    let can_export = role != event_access::CHECKIN_STAFF;
    let can_view_contacts = role != event_access::CHECKIN_STAFF;
    let can_view_financials = role == "owner" || role == event_access::EVENT_MANAGER;

    let mut registrations = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id))
        .order_by(EventRegistration::created_at.desc())
        .get()
        .await?;

    if !query.status.trim().is_empty() && query.status != "all" {
        registrations.retain(|r| r.status == query.status);
    }

    if query.export == "bib" {
        if !can_export {
            return Err(laravel::abort(404));
        }
        let mut rows: Vec<(String, &EventRegistration)> = registrations
            .iter()
            .flat_map(|registration| {
                code_list(registration.bib_numbers.as_deref())
                    .into_iter()
                    .map(move |bib| (bib, registration))
            })
            .collect();
        rows.sort_by(|left, right| left.0.cmp(&right.0));

        let esc = |v: &str| format!("\"{}\"", v.replace('"', "\"\""));
        let mut csv = String::from("\u{FEFF}No,Nomor BIB,Nama,Email,No HP,Zona,Kode Tiket,Status Pembayaran\r\n");
        for (idx, (bib, registration)) in rows.iter().enumerate() {
            csv.push_str(&format!(
                "{},{},{},{},{},{},{},{}\r\n",
                idx + 1,
                esc(bib),
                esc(&registration.name),
                esc(&registration.email),
                esc(registration.phone.as_deref().unwrap_or("")),
                esc(registration.zone_name.as_deref().unwrap_or("Reguler")),
                esc(&registration.ticket_code),
                esc(&registration.payment_status),
            ));
        }
        let filename = format!("bib-{}.csv", event.slug);
        return Ok(Response::new(csv).with_headers([
            ("Content-Type", "text/csv; charset=UTF-8".to_owned()),
            ("Content-Disposition", format!("attachment; filename=\"{filename}\"")),
        ]));
    }

    if query.export == "csv" {
        if !can_export {
            return Err(laravel::abort(404));
        }
        let mut csv = String::from(
            "\u{FEFF}No,Nama,Email,No HP,Zona,Jumlah,Total,Nomor Kursi,Nomor BIB,Kode Tiket,Status Pembayaran,Status,Check-in,Tanggal Daftar\r\n",
        );
        for (idx, r) in registrations.iter().enumerate() {
            let seats = code_list(r.seat_numbers.as_deref()).join(" | ");
            let bibs = code_list(r.bib_numbers.as_deref()).join(" | ");
            let esc = |v: &str| format!("\"{}\"", v.replace('"', "\"\""));
            csv.push_str(&format!(
                "{},{},{},{},{},{},{},{},{},{},{},{},{},{}\r\n",
                idx + 1,
                esc(&r.name),
                esc(&r.email),
                esc(r.phone.as_deref().unwrap_or("")),
                esc(r.zone_name.as_deref().unwrap_or("Reguler")),
                r.quantity,
                r.total_amount,
                esc(&seats),
                esc(&bibs),
                esc(&r.ticket_code),
                esc(&r.payment_status),
                esc(&r.status),
                esc(&r.checked_in_at.map(|d| d.to_string()).unwrap_or_default()),
                esc(&r.created_at.to_string()),
            ));
        }
        let filename = format!("peserta-{}.csv", event.slug);
        return Ok(Response::new(csv).with_headers([
            ("Content-Type", "text/csv; charset=UTF-8".to_owned()),
            ("Content-Disposition", format!("attachment; filename=\"{filename}\"")),
        ]));
    }

    let confirmed_count = registrations.iter().filter(|r| r.status == "confirmed").count();
    let pending_count = registrations.iter().filter(|r| r.status == "pending").count();
    let checked_in_count = registrations.iter().filter(|r| r.checked_in_at.is_some()).count();
    let confirmed_revenue: f64 = registrations
        .iter()
        .filter(|r| r.status == "confirmed")
        .map(|r| r.total_amount.to_string().parse::<f64>().unwrap_or_default())
        .sum();
    let has_bib = registrations
        .iter()
        .any(|registration| registration.bib_numbers.is_some());
    let registrations = registrations
        .iter()
        .map(|registration| {
            json!({
                "id": registration.id,
                "name": registration.name,
                "email": if can_view_contacts { Some(registration.email.as_str()) } else { None },
                "phone": if can_view_contacts { registration.phone.as_deref() } else { None },
                "zone_name": registration.zone_name,
                "quantity": registration.quantity,
                "seat_numbers": registration.seat_numbers,
                "bib_numbers": registration.bib_numbers,
                "total_amount": if can_view_financials { registration.total_amount.to_string() } else { "0".to_owned() },
                "ticket_code": registration.ticket_code,
                "payment_status": registration.payment_status,
                "status": registration.status,
                "checked_in_at": registration.checked_in_at.map(|value| value.to_string()),
                "created_at": registration.created_at.to_string(),
            })
        })
        .collect::<Vec<_>>();
    let confirmed_revenue = if can_view_financials { confirmed_revenue } else { 0.0 };
    let event_view = json!({ "slug": event.slug, "title": event.title, "bib_enabled": event.bib_enabled });

    Ok(inertia::render(
        "Events/Attendees",
        props! {
            event => event_view,
            registrations,
            selected_status => query.status,
            can_export,
            can_view_contacts,
            can_view_financials,
            has_bib,
            stats => json!({
                "confirmed_count": confirmed_count,
                "pending_count": pending_count,
                "checked_in_count": checked_in_count,
                "confirmed_revenue": confirmed_revenue,
            }),
        },
    )
    .into_response())
}

pub async fn check_in_station(
    Params(slug): Params<String>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Page> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    event_access::authorize_attendees(&event, &user).await?;

    let registrations = EventRegistration::query()
        .filter(EventRegistration::event_id.eq(event.id))
        .order_by(EventRegistration::created_at.desc())
        .get()
        .await?;
    let tickets = registrations
        .iter()
        .map(|registration| {
            json!({
                "id": registration.id,
                "name": registration.name,
                "ticket_code": registration.ticket_code,
                "zone_name": registration.zone_name,
                "quantity": registration.quantity,
                "bib_numbers": registration.bib_numbers,
                "status": registration.status,
                "payment_status": registration.payment_status,
                "checked_in_at": registration.checked_in_at,
            })
        })
        .collect::<Vec<_>>();
    Ok(inertia::render(
        "Events/CheckinStation",
        props! {
            event => json!({ "slug": event.slug, "title": event.title }),
            tickets,
        },
    ))
}

pub async fn check_in(
    Params((slug, id)): Params<(String, i64)>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let event = Event::query()
        .filter(Event::slug.eq(slug))
        .first()
        .await?
        .or_abort(404)?;
    event_access::authorize_attendees(&event, &user).await?;
    let mut reg = EventRegistration::find(id).await?.or_abort(404)?;
    if reg.event_id != event.id {
        return Err(laravel::abort(404));
    }
    if reg.status != "confirmed" || !matches!(reg.payment_status.as_str(), "paid" | "free") {
        inertia::flash(
            "error",
            "Tiket belum lunas atau belum terkonfirmasi sehingga tidak bisa check-in.",
        )?;
        return Ok(Redirect::to(format!("/events/{}/check-in", event.slug)));
    }
    if reg.checked_in_at.is_some() {
        inertia::flash("status", "Tiket ini sudah check-in dan tidak dapat diubah kembali.")?;
        return Ok(Redirect::to(format!("/events/{}/check-in", event.slug)));
    }
    update!(reg {
        checked_in_at: Some(laravel::now())
    })
    .await?;
    inertia::flash("status", "Status check-in peserta diperbarui.")?;
    Ok(Redirect::to(format!("/events/{}/check-in", event.slug)))
}
