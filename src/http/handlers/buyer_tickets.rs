use std::collections::HashMap;

use laravel::auth::Authenticated;
use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::http::handlers::event_payments;
use crate::http::handlers::events::{
    AttendeeDetail, RegistrationForm, code_list, compute_promo_total, normalize_nik,
    reserve_event_registration_with_user, ts_is_after_now, ts_is_before_now,
};
use crate::mail::EventPaymentLinkMail;
use crate::models::{
    Event, EventBookmark, EventJerseyAllocation, EventPromoCode, EventRegistration, EventZone, User,
};
use crate::services::midtrans::{
    client_key, confirm_paid_registration, create_snap_transaction, fail_pending_registration,
    fetch_transaction_status, is_failed_payload, is_settlement_payload, snap_js_url,
};

#[laravel::query]
pub struct BuyerTicketsQuery {
    #[default]
    pub status: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct BuyerCheckPromoInput {
    #[validate(required, max_length(64))]
    pub code: String,
    pub zone_id: Option<String>,
    #[validate(min_value(1), max_value(20))]
    pub quantity: Option<i32>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct BuyerOrderInput {
    pub name: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub ktp_number: Option<String>,
    pub gender: Option<String>,
    pub attendee_age: Option<i32>,
    pub jersey_size: Option<String>,
    pub zone_id: Option<String>,
    pub quantity: Option<i32>,
    pub agree_age: Option<bool>,
    pub promo_code: Option<String>,
    pub attendees: Option<Vec<Value>>,
    pub attendees_json: Option<String>,
    pub notes: Option<String>,
}

fn json_response(status: u16, body: Value) -> Response {
    Response::new(Json(body)).with_status(status)
}

fn decimal_to_f64(value: &laravel::numeric::Decimal) -> f64 {
    value.to_string().parse::<f64>().unwrap_or_default()
}

fn is_running_event(event: &Event, zones: &[EventZone]) -> bool {
    let keywords = ["lari", "running", "marathon", "fun run", "5k", "10k", "21k"];
    event.bib_enabled
        || [event.title.as_str(), event.tagline.as_str(), event.category.as_str()]
            .iter()
            .any(|v| {
                let lower = v.to_lowercase();
                keywords.iter().any(|kw| lower.contains(kw))
            })
        || zones.iter().any(|z| {
            let lower = z.name.to_lowercase();
            keywords.iter().any(|kw| lower.contains(kw))
        })
}

fn is_event_on_sale(event: &Event) -> bool {
    event.status == "published"
        && !event.sales_starts_at.as_ref().is_some_and(ts_is_after_now)
        && !event.sales_ends_at.as_ref().is_some_and(ts_is_before_now)
}

async fn find_event_by_code_or_slug(code_or_slug: &str) -> laravel::Result<Event> {
    let key = code_or_slug.trim();
    if let Some(ev) = Event::query()
        .filter(Event::public_code.eq(key.to_owned()))
        .first()
        .await?
    {
        return Ok(ev);
    }
    Event::query()
        .filter(Event::slug.eq(key.to_owned()))
        .first()
        .await?
        .or_abort(404)
}

async fn find_buyer_registration(user_id: &str, order_or_id: &str) -> laravel::Result<EventRegistration> {
    let key = order_or_id.trim();
    if !key.is_empty()
        && let Some(reg) = EventRegistration::query()
            .filter(EventRegistration::id.eq(key.to_owned()) & EventRegistration::user_id.eq(Some(user_id.to_owned())))
            .first()
            .await?
    {
        return Ok(reg);
    }
    if let Some(reg) = EventRegistration::query()
        .filter(
            EventRegistration::order_id.eq(Some(key.to_owned()))
                & EventRegistration::user_id.eq(Some(user_id.to_owned())),
        )
        .first()
        .await?
    {
        return Ok(reg);
    }
    EventRegistration::query()
        .filter(
            EventRegistration::ticket_code.eq(key.to_owned()) & EventRegistration::user_id.eq(Some(user_id.to_owned())),
        )
        .first()
        .await?
        .or_abort(404)
}

fn serialize_event_summary(event: &Event) -> Value {
    json!({
        "id": event.id,
        "public_code": event.public_code,
        "title": event.title,
        "slug": event.slug,
        "tagline": event.tagline,
        "category": event.category,
        "event_type": event.event_type,
        "starts_at": event.starts_at,
        "ends_at": event.ends_at,
        "timezone": event.timezone,
        "location": event.location,
        "venue_name": event.venue_name,
        "city": event.city,
        "maps_url": event.maps_url,
        "banner_url": event.banner_url,
        "is_free": event.is_free,
        "ticket_price": decimal_to_f64(&event.ticket_price),
        "status": event.status,
    })
}

fn serialize_registration(reg: &EventRegistration, event: Option<&Event>) -> Value {
    let is_paid = reg.payment_status == "paid" || reg.payment_status == "free" || reg.status == "confirmed";
    let ticket_codes = code_list(reg.ticket_codes.as_deref());
    let checked_in_tickets = code_list(reg.checked_in_tickets.as_deref());
    let seat_numbers = code_list(reg.seat_numbers.as_deref());
    let bib_numbers = code_list(reg.bib_numbers.as_deref());
    let attendees: Vec<Value> = reg
        .attendees_json
        .as_deref()
        .and_then(|raw| serde_json::from_str::<Vec<Value>>(raw).ok())
        .unwrap_or_default();

    json!({
        "id": reg.id,
        "event_id": reg.event_id,
        "user_id": reg.user_id,
        "event_zone_id": reg.event_zone_id,
        "zone_name": reg.zone_name,
        "order_id": reg.order_id,
        "quantity": reg.quantity,
        "unit_price": decimal_to_f64(&reg.unit_price),
        "total_amount": decimal_to_f64(&reg.total_amount),
        "service_fee": decimal_to_f64(&reg.service_fee),
        "payable_amount": decimal_to_f64(&reg.payable_amount),
        "status": reg.status,
        "payment_status": reg.payment_status,
        "payment_type": reg.payment_type,
        "is_paid": is_paid,
        "name": reg.name,
        "email": reg.email,
        "phone": reg.phone,
        "ktp_number": reg.ktp_number,
        "gender": reg.gender,
        "attendee_age": reg.attendee_age,
        "jersey_size": reg.jersey_size,
        "notes": reg.notes,
        "ticket_code": if is_paid { Some(reg.ticket_code.clone()) } else { None },
        "ticket_codes": if is_paid { ticket_codes } else { Vec::new() },
        "checked_in_tickets": checked_in_tickets,
        "seat_numbers": seat_numbers,
        "bib_numbers": bib_numbers,
        "attendees": attendees,
        "snap_token": reg.snap_token,
        "snap_redirect_url": reg.snap_redirect_url,
        "paid_at": reg.paid_at,
        "checked_in_at": reg.checked_in_at,
        "created_at": reg.created_at,
        "event": event.map(serialize_event_summary),
    })
}

pub async fn show_event(
    Authenticated(user): Authenticated<User>,
    Params(code): Params<String>,
) -> laravel::Result<Json<Value>> {
    let event = find_event_by_code_or_slug(&code).await?;
    if event.status != "published" && event.user_id != user.id {
        return Err(laravel::abort(404));
    }

    let zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id.clone()) & EventZone::is_active.eq(true))
        .order_by(EventZone::sort_order)
        .order_by(EventZone::price)
        .get()
        .await?;

    let allocations = EventJerseyAllocation::query()
        .filter(EventJerseyAllocation::event_id.eq(event.id.clone()))
        .get()
        .await?;

    let jersey_sizes: Vec<String> = event
        .jersey_sizes
        .as_deref()
        .and_then(|raw| serde_json::from_str(raw).ok())
        .unwrap_or_default();
    let jersey_capacities: HashMap<String, i32> = event
        .jersey_size_quantities
        .as_deref()
        .and_then(|raw| serde_json::from_str(raw).ok())
        .unwrap_or_default();

    let jersey_stock: Vec<Value> = jersey_sizes
        .iter()
        .map(|size| {
            let cap = jersey_capacities.get(size).copied().unwrap_or(0);
            let taken = allocations
                .iter()
                .find(|a| &a.size == size)
                .map(|a| a.allocated_count)
                .unwrap_or(0);
            let remaining = if cap > 0 { Some((cap - taken).max(0)) } else { None };
            json!({
                "size": size,
                "capacity": if cap > 0 { Some(cap) } else { None },
                "allocated": taken,
                "remaining": remaining,
            })
        })
        .collect();

    let zone_items: Vec<Value> = zones
        .iter()
        .map(|z| {
            let remaining = z
                .capacity
                .map(|cap| (cap - z.registered_count - z.reserved_count).max(0));
            json!({
                "id": z.id,
                "name": z.name,
                "seating_type": z.seating_type,
                "price": decimal_to_f64(&z.price),
                "capacity": z.capacity,
                "remaining_capacity": remaining,
                "description": z.description,
                "badge_color": z.badge_color,
            })
        })
        .collect();

    let is_bookmarked = EventBookmark::query()
        .filter(EventBookmark::user_id.eq(user.id.clone()) & EventBookmark::event_id.eq(event.id.clone()))
        .first()
        .await?
        .is_some();

    let remaining_event_capacity = event
        .capacity
        .map(|cap| (cap - event.registrations_count - event.reserved_count).max(0));

    let event_payload = json!({
        "id": event.id,
        "public_code": event.public_code,
        "title": event.title,
        "slug": event.slug,
        "tagline": event.tagline,
        "description": event.description,
        "category": event.category,
        "event_type": event.event_type,
        "starts_at": event.starts_at,
        "ends_at": event.ends_at,
        "timezone": event.timezone,
        "location": event.location,
        "meeting_url": event.meeting_url,
        "venue_name": event.venue_name,
        "city": event.city,
        "maps_url": event.maps_url,
        "banner_url": event.banner_url,
        "organizer_name": event.organizer_name,
        "organizer_contact": event.organizer_contact,
        "capacity": event.capacity,
        "remaining_capacity": remaining_event_capacity,
        "is_free": event.is_free,
        "ticket_price": decimal_to_f64(&event.ticket_price),
        "status": event.status,
        "age_restriction": event.age_restriction,
        "min_age": event.min_age,
        "max_age": event.max_age,
        "require_id_verification": event.require_id_verification,
        "seating_mode": event.seating_mode,
        "sales_starts_at": event.sales_starts_at,
        "sales_ends_at": event.sales_ends_at,
        "max_tickets_per_order": event.max_tickets_per_order,
        "is_refundable": event.is_refundable,
        "dress_code": event.dress_code,
        "terms_conditions": event.terms_conditions,
        "bib_enabled": event.bib_enabled,
        "jersey_size_selection_enabled": event.jersey_size_selection_enabled,
        "jersey_image_url": event.jersey_image_url,
        "is_on_sale": is_event_on_sale(&event),
        "is_running_event": is_running_event(&event, &zones),
        "is_bookmarked": is_bookmarked,
    });

    Ok(Json(json!({
        "success": true,
        "event": event_payload,
        "zones": zone_items,
        "jersey_stock": jersey_stock,
    })))
}

pub async fn check_promo(
    Authenticated(_user): Authenticated<User>,
    Params(code): Params<String>,
    Valid(input): Valid<BuyerCheckPromoInput>,
) -> laravel::Result<Json<Value>> {
    let event = find_event_by_code_or_slug(&code).await?;
    let promo_code = input.code.trim();
    let Some(promo) = EventPromoCode::query()
        .filter(EventPromoCode::event_id.eq(event.id.clone()) & EventPromoCode::code.eq(promo_code.to_owned()))
        .first()
        .await?
    else {
        return Ok(Json(json!({
            "success": false,
            "valid": false,
            "message": "Kode promo tidak ditemukan untuk event ini."
        })));
    };
    if promo.used_at.is_some() {
        return Ok(Json(json!({
            "success": false,
            "valid": false,
            "message": "Kode promo ini sudah pernah digunakan."
        })));
    }

    let quantity = input.quantity.unwrap_or(1).max(1);
    let unit_price = if let Some(zone_id) = input.zone_id {
        EventZone::query()
            .filter(
                EventZone::id.eq(zone_id)
                    & EventZone::event_id.eq(event.id.clone())
                    & EventZone::is_active.eq(true),
            )
            .first()
            .await?
            .map(|z| decimal_to_f64(&z.price))
            .unwrap_or_else(|| decimal_to_f64(&event.ticket_price))
    } else {
        decimal_to_f64(&event.ticket_price)
    };

    let subtotal = unit_price * f64::from(quantity);
    let total_after_discount = compute_promo_total(subtotal, &promo.discount_type, &promo.discount_value);
    let discount_amount = (subtotal - total_after_discount).max(0.0);
    let service_fee = if total_after_discount.round() <= 0.0 {
        0.0
    } else {
        (total_after_discount * 0.035).round()
    };
    let payable_amount = total_after_discount + service_fee;

    Ok(Json(json!({
        "success": true,
        "valid": true,
        "code": promo.code,
        "campaign_name": promo.campaign_name,
        "discount_type": promo.discount_type,
        "discount_value": decimal_to_f64(&promo.discount_value),
        "subtotal": subtotal,
        "discount_amount": discount_amount,
        "total_after_discount": total_after_discount,
        "service_fee": service_fee,
        "payable_amount": payable_amount,
    })))
}

pub async fn store_order(
    Authenticated(user): Authenticated<User>,
    Params(code): Params<String>,
    Valid(input): Valid<BuyerOrderInput>,
) -> laravel::Result<Response> {
    let event = find_event_by_code_or_slug(&code).await?;
    let name = input
        .name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(user.name.as_str())
        .to_owned();
    let email = input
        .email
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(user.email.as_str())
        .to_ascii_lowercase();

    if name.chars().count() < 2 {
        return Ok(json_response(
            422,
            json!({
                "success": false,
                "message": "Nama lengkap minimal 2 karakter."
            }),
        ));
    }

    if input
        .ktp_number
        .as_deref()
        .map(str::trim)
        .filter(|raw| !raw.is_empty())
        .is_some_and(|raw| raw.chars().filter(|c| c.is_ascii_digit()).count() != 16)
    {
        return Ok(json_response(
            422,
            json!({
                "success": false,
                "message": "Nomor KTP (NIK) harus terdiri dari 16 digit angka."
            }),
        ));
    }

    let gender = input
        .gender
        .as_deref()
        .map(str::trim)
        .filter(|g| !g.is_empty())
        .map(str::to_ascii_lowercase);
    if gender
        .as_deref()
        .is_some_and(|g| !matches!(g, "pria" | "wanita"))
    {
        return Ok(json_response(
            422,
            json!({
                "success": false,
                "message": "Pilih jenis kelamin Pria atau Wanita."
            }),
        ));
    }

    let quantity = input.quantity.unwrap_or(1);
    if !(1..=20).contains(&quantity) {
        return Ok(json_response(
            422,
            json!({
                "success": false,
                "message": "Jumlah tiket harus antara 1 hingga 20."
            }),
        ));
    }

    let event_zones = EventZone::query()
        .filter(EventZone::event_id.eq(event.id.clone()) & EventZone::is_active.eq(true))
        .get()
        .await?;
    if is_running_event(&event, &event_zones) && quantity > 1 {
        return Ok(json_response(
            422,
            json!({
                "success": false,
                "message": "Event lari hanya menerima 1 tiket per pendaftaran."
            }),
        ));
    }

    let attendees_json = match input.attendees {
        Some(list) => Some(serde_json::to_string(&list)?),
        None => input.attendees_json,
    };

    if quantity > 1
        && let Some(raw_attendees) = attendees_json.as_deref().map(str::trim).filter(|s| !s.is_empty())
    {
        let Ok(extra) = serde_json::from_str::<Vec<AttendeeDetail>>(raw_attendees) else {
            return Ok(json_response(
                422,
                json!({
                    "success": false,
                    "message": "Format data peserta tambahan tidak valid."
                }),
            ));
        };
        if extra.len() != (quantity as usize).saturating_sub(1) {
            return Ok(json_response(
                422,
                json!({
                    "success": false,
                    "message": "Lengkapi data peserta untuk setiap tiket yang dipesan."
                }),
            ));
        }
        let mut seen_niks = std::collections::HashSet::new();
        if let Some(primary_nik) = normalize_nik(input.ktp_number.as_deref()) {
            seen_niks.insert(primary_nik);
        }
        for attendee in &extra {
            if attendee.name.trim().len() < 2 {
                return Ok(json_response(
                    422,
                    json!({
                        "success": false,
                        "message": "Nama lengkap setiap peserta wajib diisi."
                    }),
                ));
            }
            if attendee
                .ktp_number
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .is_some_and(|s| s.chars().filter(|c| c.is_ascii_digit()).count() != 16)
            {
                return Ok(json_response(
                    422,
                    json!({
                        "success": false,
                        "message": "Nomor KTP (NIK) setiap peserta harus 16 digit angka."
                    }),
                ));
            }
            if let Some(nik) = normalize_nik(attendee.ktp_number.as_deref())
                && !seen_niks.insert(nik)
            {
                return Ok(json_response(
                    422,
                    json!({
                        "success": false,
                        "message": "Nomor KTP (NIK) setiap peserta harus berbeda."
                    }),
                ));
            }
        }
    }

    let form = RegistrationForm {
        name,
        email,
        phone: input.phone.or_else(|| user.whatsapp.clone()),
        ktp_number: input.ktp_number,
        gender,
        attendee_age: input.attendee_age,
        jersey_size: input.jersey_size,
        zone_id: input.zone_id,
        quantity: Some(quantity),
        agree_age: input.agree_age,
        promo_code: input.promo_code,
        attendees_json,
        notes: input.notes,
    };

    let registration = match reserve_event_registration_with_user(
        &event.id,
        Some(user.id.clone()),
        &form,
        quantity,
    )
    .await?
    {
        Ok(reg) => reg,
        Err(message) => {
            return Ok(json_response(
                422,
                json!({
                    "success": false,
                    "message": message,
                }),
            ));
        }
    };

    let total_value = decimal_to_f64(&registration.payable_amount);
    if total_value <= 0.0 {
        let confirmed = confirm_paid_registration(&registration.id, None).await?;
        return Ok(json_response(
            201,
            json!({
                "success": true,
                "requires_payment": false,
                "ticket": serialize_registration(&confirmed, Some(&event)),
            }),
        ));
    }

    let order_id = registration.order_id.clone().ok_or_else(|| laravel::abort(500))?;
    let total_idr = total_value.round() as i64;
    let finish_url = format!(
        "{}/events/{}/{}",
        laravel::config().app.url.trim_end_matches('/'),
        event.public_code,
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
            fail_pending_registration(&registration.id, "failed", json!({ "reason": "payment_gateway_error" })).await?;
            return Err(error);
        }
    };

    let snap_token = snap["token"].as_str().map(str::to_owned);
    let snap_redirect_url = snap["redirect_url"].as_str().map(str::to_owned);
    if snap_token.is_none() && snap_redirect_url.is_none() {
        fail_pending_registration(&registration.id, "failed", json!({ "reason": "empty_gateway_response" })).await?;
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
    crate::mail::send_non_blocking(
        registration.email.clone(),
        EventPaymentLinkMail::from_models(&event, &registration, signed_payment_url),
    )
    .await;

    Ok(json_response(
        201,
        json!({
            "success": true,
            "requires_payment": true,
            "payment": {
                "order_id": registration.order_id,
                "snap_token": registration.snap_token,
                "snap_redirect_url": registration.snap_redirect_url,
                "client_key": client_key(),
                "snap_js_url": snap_js_url(),
            },
            "ticket": serialize_registration(&registration, Some(&event)),
        }),
    ))
}

pub async fn index_tickets(
    Authenticated(user): Authenticated<User>,
    Query(query): Query<BuyerTicketsQuery>,
) -> laravel::Result<Json<Value>> {
    let registrations = EventRegistration::query()
        .filter(EventRegistration::user_id.eq(Some(user.id.clone())))
        .order_by(EventRegistration::id.desc())
        .get()
        .await?;

    let event_ids: Vec<String> = registrations
        .iter()
        .map(|r| r.event_id.clone())
        .collect::<std::collections::HashSet<_>>()
        .into_iter()
        .collect();

    let mut events_by_id: HashMap<String, Event> = HashMap::new();
    if !event_ids.is_empty() {
        let events = Event::query().filter(Event::id.is_in(event_ids)).get().await?;
        for ev in events {
            events_by_id.insert(ev.id.clone(), ev);
        }
    }

    let filter_status = query.status.trim().to_ascii_lowercase();
    let now_ts = laravel::now().timestamp();
    let items: Vec<Value> = registrations
        .iter()
        .filter(|reg| {
            let ev = events_by_id.get(&reg.event_id);
            match filter_status.as_str() {
                "" | "all" => true,
                "paid" | "confirmed" => {
                    reg.payment_status == "paid" || reg.payment_status == "free" || reg.status == "confirmed"
                }
                "pending" => reg.payment_status == "pending" && reg.status == "pending",
                "failed" | "cancelled" | "expired" => {
                    matches!(reg.payment_status.as_str(), "failed" | "cancelled" | "expired")
                        || reg.status == "cancelled"
                }
                "upcoming" => {
                    let paid =
                        reg.payment_status == "paid" || reg.payment_status == "free" || reg.status == "confirmed";
                    paid && ev.is_some_and(|e| e.starts_at >= now_ts)
                }
                "past" => {
                    let paid =
                        reg.payment_status == "paid" || reg.payment_status == "free" || reg.status == "confirmed";
                    paid && ev.is_some_and(|e| e.starts_at < now_ts)
                }
                _ => true,
            }
        })
        .map(|reg| serialize_registration(reg, events_by_id.get(&reg.event_id)))
        .collect();

    Ok(Json(json!({
        "success": true,
        "tickets": items,
    })))
}

pub async fn show_ticket(
    Authenticated(user): Authenticated<User>,
    Params(order_or_id): Params<String>,
) -> laravel::Result<Json<Value>> {
    let reg = find_buyer_registration(&user.id, &order_or_id).await?;
    let event = Event::find(&reg.event_id).await?;

    Ok(Json(json!({
        "success": true,
        "ticket": serialize_registration(&reg, event.as_ref()),
    })))
}

pub async fn refresh_payment(
    Authenticated(user): Authenticated<User>,
    Params(order_or_id): Params<String>,
) -> laravel::Result<Json<Value>> {
    let mut reg = find_buyer_registration(&user.id, &order_or_id).await?;
    if reg.payment_status == "pending"
        && let Some(order_id) = reg.order_id.clone()
        && let Some(payload) = fetch_transaction_status(&order_id).await?
    {
        let expected_amount = decimal_to_f64(&reg.payable_amount);
        if is_settlement_payload(&payload, expected_amount) {
            reg = confirm_paid_registration(&reg.id, Some(payload)).await?;
        } else if let Some(failed) = is_failed_payload(&payload) {
            reg = fail_pending_registration(&reg.id, failed, payload).await?;
        }
    }

    let event = Event::find(&reg.event_id).await?;
    Ok(Json(json!({
        "success": true,
        "ticket": serialize_registration(&reg, event.as_ref()),
    })))
}

pub async fn cancel_order(
    Authenticated(user): Authenticated<User>,
    Params(order_or_id): Params<String>,
) -> laravel::Result<Response> {
    let reg = find_buyer_registration(&user.id, &order_or_id).await?;
    if reg.payment_status != "pending" || reg.status != "pending" {
        return Ok(json_response(
            422,
            json!({
                "success": false,
                "message": "Hanya pesanan dengan status menunggu pembayaran yang dapat dibatalkan."
            }),
        ));
    }

    let updated = fail_pending_registration(
        &reg.id,
        "cancelled",
        json!({ "reason": "cancelled_by_buyer" }),
    )
    .await?;
    let event = Event::find(&updated.event_id).await?;

    Ok(json_response(
        200,
        json!({
            "success": true,
            "ticket": serialize_registration(&updated, event.as_ref()),
        }),
    ))
}

pub async fn index_bookmarks(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    let bookmarks = EventBookmark::query()
        .filter(EventBookmark::user_id.eq(user.id.clone()))
        .order_by(EventBookmark::id.desc())
        .get()
        .await?;

    let event_ids: Vec<String> = bookmarks.iter().map(|b| b.event_id.clone()).collect();
    let mut events_by_id: HashMap<String, Event> = HashMap::new();
    if !event_ids.is_empty() {
        let events = Event::query().filter(Event::id.is_in(event_ids)).get().await?;
        for ev in events {
            events_by_id.insert(ev.id.clone(), ev);
        }
    }

    let items: Vec<Value> = bookmarks
        .iter()
        .filter_map(|b| {
            events_by_id.get(&b.event_id).map(|ev| {
                json!({
                    "bookmark_id": b.id,
                    "saved_at": b.created_at,
                    "event": serialize_event_summary(ev),
                })
            })
        })
        .collect();

    Ok(Json(json!({
        "success": true,
        "bookmarks": items,
    })))
}

pub async fn store_bookmark(
    Authenticated(user): Authenticated<User>,
    Params(code): Params<String>,
) -> laravel::Result<Json<Value>> {
    let event = find_event_by_code_or_slug(&code).await?;
    if event.status != "published" && event.user_id != user.id {
        return Err(laravel::abort(404));
    }

    let existing = EventBookmark::query()
        .filter(EventBookmark::user_id.eq(user.id.clone()) & EventBookmark::event_id.eq(event.id.clone()))
        .first()
        .await?;

    if existing.is_none() {
        create!(EventBookmark {
            id: crate::support::ids::next_id("event_bookmarks").await?,
            user_id: user.id.clone(),
            event_id: event.id.clone(),
        })
        .await?;
    }

    Ok(Json(json!({
        "success": true,
        "bookmarked": true,
        "event_id": event.id,
        "public_code": event.public_code,
    })))
}

pub async fn destroy_bookmark(
    Authenticated(user): Authenticated<User>,
    Params(code): Params<String>,
) -> laravel::Result<Json<Value>> {
    let event = find_event_by_code_or_slug(&code).await?;
    if let Some(bookmark) = EventBookmark::query()
        .filter(EventBookmark::user_id.eq(user.id.clone()) & EventBookmark::event_id.eq(event.id.clone()))
        .first()
        .await?
    {
        bookmark.delete().await?;
    }

    Ok(Json(json!({
        "success": true,
        "bookmarked": false,
        "event_id": event.id,
        "public_code": event.public_code,
    })))
}
