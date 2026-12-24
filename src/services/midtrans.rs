use laravel::db;
use laravel::http::client;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan};
use serde_json::{Value, json};
use sha2::{Digest, Sha512};

use crate::config::services::Midtrans;
use crate::http::handlers::events::AttendeeDetail;
use crate::mail::EventTicketConfirmedMail;
use crate::models::{
    Event, EventJerseyAllocation, EventPromoCode, EventRegistration, EventRegistrationNik, EventZone,
};

pub fn is_production() -> bool {
    laravel::config()
        .section::<Midtrans>()
        .is_production
        .as_deref()
        .is_some_and(|v| v.eq_ignore_ascii_case("true"))
}

pub fn server_key() -> Option<String> {
    laravel::config()
        .section::<Midtrans>()
        .server_key
        .as_deref()
        .map(str::trim)
        .filter(|k| !k.is_empty())
        .map(str::to_owned)
}

pub fn client_key() -> String {
    laravel::config()
        .section::<Midtrans>()
        .client_key
        .clone()
        .unwrap_or_default()
}

pub fn snap_js_url() -> &'static str {
    if is_production() {
        "https://app.midtrans.com/snap/snap.js"
    } else {
        "https://app.sandbox.midtrans.com/snap/snap.js"
    }
}

pub fn snap_api_url(path: &str) -> String {
    let host = if is_production() {
        "https://app.midtrans.com"
    } else {
        "https://app.sandbox.midtrans.com"
    };
    format!("{host}{path}")
}

pub fn core_api_url(path: &str) -> String {
    let host = if is_production() {
        "https://api.midtrans.com"
    } else {
        "https://api.sandbox.midtrans.com"
    };
    format!("{host}{path}")
}

pub async fn create_snap_transaction(
    order_id: &str,
    amount: i64,
    item_id: &str,
    item_name: &str,
    customer_name: &str,
    customer_email: Option<&str>,
    customer_phone: Option<&str>,
    finish_redirect_url: Option<&str>,
) -> laravel::Result<Value> {
    let key = server_key().ok_or_else(|| laravel::abort(503))?;
    let mut customer = serde_json::Map::new();
    customer.insert("first_name".to_owned(), Value::String(customer_name.to_owned()));
    if let Some(email) = customer_email.filter(|v| !v.trim().is_empty()) {
        customer.insert("email".to_owned(), Value::String(email.trim().to_owned()));
    }
    if let Some(phone) = customer_phone.filter(|v| !v.trim().is_empty()) {
        customer.insert("phone".to_owned(), Value::String(phone.trim().to_owned()));
    }

    let safe_item_name: String = item_name.chars().take(50).collect();
    let mut payload = json!({
        "transaction_details": {
            "order_id": order_id,
            "gross_amount": amount,
        },
        "item_details": [{
            "id": item_id,
            "price": amount,
            "quantity": 1,
            "name": safe_item_name,
        }],
        "customer_details": Value::Object(customer),
    });

    if let Some(finish_url) = finish_redirect_url.filter(|u| !u.trim().is_empty()) {
        if let Some(obj) = payload.as_object_mut() {
            obj.insert("callbacks".to_owned(), json!({ "finish": finish_url }));
        }
    }

    let response = client::post(snap_api_url("/snap/v1/transactions"))
        .basic_auth(&key, "")
        .json(payload)
        .await?;
    if !response.successful() {
        return Err(laravel::abort(502));
    }
    let data = response.json::<Value>()?;
    if data["token"].as_str().is_none() || data["redirect_url"].as_str().is_none() {
        return Err(laravel::abort(502));
    }
    Ok(data)
}

pub async fn fetch_transaction_status(order_id: &str) -> laravel::Result<Option<Value>> {
    let Some(key) = server_key() else {
        return Ok(None);
    };
    let response = client::get(core_api_url(&format!("/v2/{order_id}/status")))
        .basic_auth(&key, "")
        .await;
    let Ok(res) = response else {
        return Ok(None);
    };
    if !res.successful() {
        return Ok(None);
    }
    Ok(res.json::<Value>().ok())
}

pub fn verify_webhook_signature(order_id: &str, status_code: &str, gross_amount: &str, signature_key: &str) -> bool {
    let Some(key) = server_key() else {
        return false;
    };
    let expected = hex::encode(Sha512::digest(
        format!("{order_id}{status_code}{gross_amount}{key}").as_bytes(),
    ));
    let Ok(provided) = hex::decode(signature_key) else {
        return false;
    };
    let Ok(expected) = hex::decode(expected) else {
        return false;
    };
    if expected.len() != provided.len() {
        return false;
    }
    expected
        .iter()
        .zip(provided)
        .fold(0_u8, |diff, (left, right)| diff | (left ^ right))
        == 0
}

pub fn is_settlement_payload(payload: &Value, expected_amount: f64) -> bool {
    let transaction = payload["transaction_status"]
        .as_str()
        .unwrap_or_default()
        .to_ascii_lowercase();
    let paid_amount = payload["gross_amount"]
        .as_str()
        .and_then(|v| v.parse::<f64>().ok())
        .or_else(|| payload["gross_amount"].as_f64());
    let amount_matches = paid_amount.is_some_and(|amt| (amt - expected_amount).abs() < 0.01);
    let fraud_ok = payload["fraud_status"]
        .as_str()
        .unwrap_or("accept")
        .eq_ignore_ascii_case("accept");
    amount_matches && (transaction == "settlement" || (transaction == "capture" && fraud_ok))
}

pub fn is_failed_payload(payload: &Value) -> Option<&'static str> {
    let status = payload["transaction_status"]
        .as_str()
        .unwrap_or_default()
        .to_ascii_lowercase();
    match status.as_str() {
        "expire" => Some("expired"),
        "cancel" => Some("cancelled"),
        "deny" => Some("failed"),
        _ => None,
    }
}

/// Idempotently confirms a paid event registration inside a database transaction,
/// allocates sequential seat numbers if numbered seating is configured,
/// increments `event.registrations_count` and `zone.registered_count`,
/// and emails the attendee's e-ticket confirmation.
pub async fn confirm_paid_registration(
    registration_id: &str,
    payload: Option<Value>,
) -> laravel::Result<EventRegistration> {
    let registration_id = registration_id.to_owned();
    let (updated_reg, event_opt, newly_confirmed) = db::transaction(async |_| {
        let registration_event_id = EventRegistration::query()
            .filter(EventRegistration::id.eq(registration_id.clone()))
            .first()
            .await?
            .or_abort(404)?
            .event_id;
        let mut event = Event::query()
            .filter(Event::id.eq(registration_event_id))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        let mut reg = EventRegistration::query()
            .filter(EventRegistration::id.eq(registration_id.clone()))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;

        if reg.payment_status == "paid" || reg.payment_status == "free" || reg.status == "confirmed" {
            return Ok((reg, Some(event), false));
        }
        let was_pending = reg.payment_status == "pending";
        let qty = reg.quantity.max(1);

        let mut allocated_seats: Option<Vec<String>> = reg
            .seat_numbers
            .as_deref()
            .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
            .filter(|v| !v.is_empty());
        let mut allocated_bibs: Option<Vec<String>> = reg
            .bib_numbers
            .as_deref()
            .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
            .filter(|v| !v.is_empty());

        if let Some(ref zone_id) = reg.event_zone_id {
            if let Some(mut zone) = EventZone::query()
                .filter(EventZone::id.eq(zone_id.clone()))
                .lock_for_update()
                .first()
                .await?
            {
                if let Some(cap) = zone.capacity {
                    let next_zone_count = zone.registered_count.checked_add(qty).ok_or_else(|| laravel::abort(409))?;
                    if next_zone_count > cap {
                        return Err(laravel::abort(409));
                    }
                }
                if let Some(cap) = event.capacity {
                    let next_event_count = event.registrations_count.checked_add(qty).ok_or_else(|| laravel::abort(409))?;
                    if next_event_count > cap {
                        return Err(laravel::abort(409));
                    }
                }
                let start_num = zone.seat_start.unwrap_or(1).max(1) + zone.registered_count.max(0);
                if allocated_seats.is_none() && zone.seating_type == "numbered" {
                    let prefix = zone
                        .seat_prefix
                        .as_deref()
                        .filter(|p| !p.trim().is_empty())
                        .unwrap_or("S");
                    let seats = (0..qty)
                        .map(|i| format!("{prefix}{:02}", start_num + i))
                        .collect::<Vec<_>>();
                    allocated_seats = Some(seats);
                }
                if allocated_bibs.is_none() {
                    allocated_bibs = allocate_bib_numbers(&event, Some(&zone), qty);
                }
                let next_registered = zone.registered_count.checked_add(qty).ok_or_else(|| laravel::abort(409))?;
                let next_zone_reserved = if was_pending {
                    zone.reserved_count.saturating_sub(qty)
                } else {
                    zone.reserved_count
                };
                update!(zone {
                    registered_count: next_registered,
                    reserved_count: next_zone_reserved,
                })
                .await?;
            }
        } else {
            if let Some(cap) = event.capacity {
                let next_event_count = event.registrations_count.checked_add(qty).ok_or_else(|| laravel::abort(409))?;
                if next_event_count > cap {
                    return Err(laravel::abort(409));
                }
            }
            if allocated_seats.is_none() && event.seating_mode == "numbered" {
                let start_num = 1 + event.registrations_count.max(0);
                let seats = (0..qty).map(|i| format!("A{:02}", start_num + i)).collect::<Vec<_>>();
                allocated_seats = Some(seats);
            }
            if allocated_bibs.is_none() {
                allocated_bibs = allocate_bib_numbers(&event, None, qty);
            }
        }

        let next_event_count = event.registrations_count.checked_add(qty).ok_or_else(|| laravel::abort(409))?;
        let next_event_reserved = if was_pending {
            event.reserved_count.saturating_sub(qty)
        } else {
            event.reserved_count
        };
        update!(event {
            registrations_count: next_event_count,
            reserved_count: next_event_reserved,
        })
        .await?;

        let qr_url = payload
            .as_ref()
            .and_then(|p| p["actions"].as_array())
            .and_then(|actions| actions.iter().find(|a| a["name"] == "generate-qr-code"))
            .and_then(|a| a["url"].as_str())
            .map(str::to_owned)
            .or_else(|| reg.qr_url.clone());
        let qr_string = payload
            .as_ref()
            .and_then(|p| p["qr_string"].as_str())
            .map(str::to_owned)
            .or_else(|| reg.qr_string.clone());
        let seat_json: Option<String> = allocated_seats
            .as_ref()
            .and_then(|s| serde_json::to_string(s).ok())
            .or_else(|| reg.seat_numbers.clone());
        let bib_json: Option<String> = allocated_bibs.as_ref().and_then(|b| serde_json::to_string(b).ok());
        let raw_payload = payload.or_else(|| reg.payment_raw_response.clone());
        let payment_status = if reg.payment_type.as_deref() == Some("free") {
            "free"
        } else {
            "paid"
        };

        update!(reg {
            status: "confirmed",
            payment_status,
            paid_at: Some(laravel::now()),
            qr_url,
            qr_string,
            seat_numbers: seat_json,
            bib_numbers: bib_json,
            payment_raw_response: raw_payload,
        })
        .await?;

        Ok((reg, Some(event), true))
    })
    .await?;

    if newly_confirmed {
        if let Some(event) = event_opt {
            crate::mail::send_non_blocking(
                updated_reg.email.clone(),
                EventTicketConfirmedMail::from_models(&event, &updated_reg),
            )
            .await;
        }
    }

    Ok(updated_reg)
}

fn allocate_bib_numbers(event: &Event, zone: Option<&EventZone>, quantity: i32) -> Option<Vec<String>> {
    if !event.bib_enabled {
        return None;
    }
    let prefix = zone
        .and_then(|zone| zone.bib_prefix.as_deref())
        .or(event.bib_prefix.as_deref())
        .map(str::trim)
        .filter(|prefix| !prefix.is_empty())
        .unwrap_or("BIB-");
    let digits = usize::try_from(event.bib_digits.clamp(1, 8)).unwrap_or(4);
    let start = i64::from(event.bib_start.max(1)) + i64::from(event.registrations_count.max(0));

    Some(
        (0..quantity.max(1))
            .map(|offset| format!("{}{:0width$}", prefix, start + i64::from(offset), width = digits))
            .collect(),
    )
}

pub async fn fail_pending_registration(
    registration_id: &str,
    status: &str,
    payload: Value,
) -> laravel::Result<EventRegistration> {
    let registration_id = registration_id.to_owned();
    db::transaction(async |_| {
        let registration_event_id = EventRegistration::query()
            .filter(EventRegistration::id.eq(registration_id.clone()))
            .first()
            .await?
            .or_abort(404)?
            .event_id;
        let mut event = Event::query()
            .filter(Event::id.eq(registration_event_id))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        let mut registration = EventRegistration::query()
            .filter(EventRegistration::id.eq(registration_id.clone()))
            .lock_for_update()
            .first()
            .await?
            .or_abort(404)?;
        if registration.payment_status != "pending" {
            return Ok(registration);
        }

        let qty = registration.quantity.max(1);

        if let Some(ref zone_id) = registration.event_zone_id {
            if let Some(mut zone) = EventZone::query()
                .filter(EventZone::id.eq(zone_id.clone()))
                .lock_for_update()
                .first()
                .await?
            {
                update!(zone {
                    reserved_count: zone.reserved_count.saturating_sub(qty)
                })
                .await?;
            }
        }

        update!(event {
            reserved_count: event.reserved_count.saturating_sub(qty)
        })
        .await?;

        if let Some(ref promo_id) = registration.promo_code_id {
            if let Some(mut promo) = EventPromoCode::query()
                .filter(EventPromoCode::id.eq(promo_id.clone()))
                .lock_for_update()
                .first()
                .await?
            {
                update!(promo {
                    attendee_name: None::<String>,
                    attendee_phone: None::<String>,
                    used_at: None::<Timestamp>,
                })
                .await?;
            }
        }

        let nik_rows = EventRegistrationNik::query()
            .filter(EventRegistrationNik::registration_id.eq(registration.id.clone()))
            .get()
            .await?;
        for nik_row in nik_rows {
            nik_row.delete().await?;
        }

        let mut jersey_counts: std::collections::HashMap<String, i32> = std::collections::HashMap::new();
        if let Some(size) = registration
            .jersey_size
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            *jersey_counts.entry(size.to_owned()).or_insert(0) += 1;
        }
        if let Some(extra) = registration
            .attendees_json
            .as_deref()
            .and_then(|raw| serde_json::from_str::<Vec<AttendeeDetail>>(raw).ok())
        {
            for attendee in extra {
                if let Some(size) = attendee
                    .jersey_size
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    *jersey_counts.entry(size.to_owned()).or_insert(0) += 1;
                }
            }
        }
        for (size, count) in jersey_counts {
            if let Some(mut allocation) = EventJerseyAllocation::query()
                .filter(EventJerseyAllocation::event_id.eq(event.id.clone()) & EventJerseyAllocation::size.eq(size))
                .lock_for_update()
                .first()
                .await?
            {
                update!(allocation {
                    allocated_count: allocation.allocated_count.saturating_sub(count),
                })
                .await?;
            }
        }

        update!(registration {
            status: status.to_owned(),
            payment_status: status.to_owned(),
            payment_raw_response: Some(payload),
        })
        .await?;

        Ok(registration)
    })
    .await
}

/// Reconciles pending registrations older than 30 minutes against Midtrans
/// and releases expired/abandoned reservations so held quotas, promo codes,
/// NIKs, and jersey sizes return to the available pool.
pub async fn release_stale_pending_registrations() -> laravel::Result<usize> {
    let now = laravel::now();
    let check_cutoff = (now.clone() - 30.minutes()).timestamp();
    let expire_cutoff = (now - 24.hours()).timestamp();

    let pending = EventRegistration::query()
        .filter(
            EventRegistration::payment_status.eq("pending")
                & EventRegistration::created_at.lt(check_cutoff),
        )
        .order_by(EventRegistration::created_at)
        .limit(50)
        .get()
        .await?;

    let mut released = 0_usize;
    for reg in pending {
        let is_past_expiry = reg.created_at <= expire_cutoff;
        let Some(order_id) = reg.order_id.as_deref() else {
            let _ = fail_pending_registration(&reg.id, "expired", json!({ "reason": "stale_pending_no_order" })).await?;
            released += 1;
            continue;
        };

        let expected_amount = reg.payable_amount.to_string().parse::<f64>().unwrap_or_default();
        if let Some(payload) = fetch_transaction_status(order_id).await? {
            if is_settlement_payload(&payload, expected_amount) {
                let _ = confirm_paid_registration(&reg.id, Some(payload)).await?;
            } else if let Some(failed) = is_failed_payload(&payload) {
                let _ = fail_pending_registration(&reg.id, failed, payload).await?;
                released += 1;
            } else if is_past_expiry {
                let _ = fail_pending_registration(&reg.id, "expired", payload).await?;
                released += 1;
            }
        } else if is_past_expiry {
            let _ = fail_pending_registration(&reg.id, "expired", json!({ "reason": "stale_pending_timeout" })).await?;
            released += 1;
        }
    }

    Ok(released)
}

pub fn format_rupiah(amount: i64) -> String {
    let negative = amount < 0;
    let s = amount.abs().to_string();
    let mut out = String::new();
    for (idx, ch) in s.chars().rev().enumerate() {
        if idx > 0 && idx % 3 == 0 {
            out.push('.');
        }
        out.push(ch);
    }
    let digits: String = out.chars().rev().collect();
    if negative {
        format!("-Rp {digits}")
    } else {
        format!("Rp {digits}")
    }
}
