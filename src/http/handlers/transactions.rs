use std::collections::{BTreeMap, HashMap, HashSet};

use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::http::handlers::dashboard::{range_cutoff_prefix, ts_in_range};
use crate::models::{
    Event, EventRegistration, EventWithdrawal, EventZone, Link, ObsOverlay, PaymentAccount, Product, Tip, Transaction,
    User, UserKyc,
};

#[laravel::query]
pub struct AdvancedRangeQuery {
    #[default]
    pub range: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct LedgerInput {
    #[validate(required, max_length(150))]
    pub title: String,
    pub transaction_type: Option<String>,
    pub r#type: Option<String>,
    #[validate(min_value(1))]
    pub amount: f64,
    #[validate(max_length(80))]
    pub category: Option<String>,
    #[validate(max_length(500))]
    pub note: Option<String>,
    #[validate(max_length(500))]
    pub description: Option<String>,
    pub transaction_date: Option<String>,
}

#[derive(Serialize, Default)]
struct DailyPoint {
    date: String,
    tip_revenue: f64,
    event_revenue: f64,
    tip_count: i64,
    ticket_count: i64,
}

fn dec_to_f64(value: &Decimal) -> f64 {
    value.to_string().parse::<f64>().unwrap_or_default()
}

pub async fn dashboard(
    Authenticated(user): Authenticated<User>,
    Query(query): Query<AdvancedRangeQuery>,
) -> laravel::Result<Page> {
    let range = match query.range.as_str() {
        "7d" | "30d" | "90d" | "all" => query.range.clone(),
        _ => "30d".to_owned(),
    };
    let cutoff = range_cutoff_prefix(&range);

    let all_tips = Tip::query()
        .filter(Tip::user_id.eq(user.id) & Tip::status.eq("settlement"))
        .order_by(Tip::created_at.desc())
        .get()
        .await?;
    let tips: Vec<Tip> = all_tips
        .into_iter()
        .filter(|t| ts_in_range(&t.created_at.to_string(), cutoff.as_deref()))
        .collect();

    let events = Event::query()
        .filter(Event::user_id.eq(user.id))
        .order_by(Event::starts_at.desc())
        .get()
        .await?;

    let links = Link::query()
        .filter(Link::user_id.eq(user.id))
        .order_by(Link::clicks.desc())
        .get()
        .await?;
    let products = Product::query().filter(Product::user_id.eq(user.id)).get().await?;
    let ledger = Transaction::query()
        .filter(Transaction::user_id.eq(user.id))
        .order_by(Transaction::transaction_date.desc())
        .get()
        .await?;
    let withdrawals = EventWithdrawal::query()
        .filter(EventWithdrawal::user_id.eq(user.id))
        .order_by(EventWithdrawal::created_at.desc())
        .get()
        .await?;
    let kyc = UserKyc::query().filter(UserKyc::user_id.eq(user.id)).first().await?;
    let overlay = ObsOverlay::query()
        .filter(ObsOverlay::user_id.eq(user.id))
        .first()
        .await?;
    let payout_accounts = PaymentAccount::query()
        .filter(PaymentAccount::user_id.eq(user.id) & PaymentAccount::account_type.eq("bank"))
        .get()
        .await?;

    let mut tip_revenue = 0.0_f64;
    let mut media_with_count = 0_i64;
    let mut media_with_amount = 0.0_f64;
    let mut media_regular_count = 0_i64;
    let mut media_regular_amount = 0.0_f64;
    let mut payment_map: HashMap<String, (i64, f64)> = HashMap::new();
    let mut supporter_map: HashMap<String, (String, String, i64, f64)> = HashMap::new();
    let mut supporters_set: HashSet<String> = HashSet::new();
    let mut daily_map: BTreeMap<String, DailyPoint> = BTreeMap::new();

    for t in &tips {
        let amt = f64::from(t.amount);
        tip_revenue += amt;
        let pm = if t.payment_type.trim().is_empty() {
            "Midtrans Snap".to_owned()
        } else {
            t.payment_type.clone()
        };
        let pm_entry = payment_map.entry(pm).or_insert((0, 0.0));
        pm_entry.0 += 1;
        pm_entry.1 += amt;

        if t.media_url.as_ref().is_some_and(|u| !u.trim().is_empty()) {
            media_with_count += 1;
            media_with_amount += amt;
        } else {
            media_regular_count += 1;
            media_regular_amount += amt;
        }

        let sup_key = t
            .donor_email
            .as_deref()
            .filter(|e| !e.trim().is_empty())
            .map(str::to_ascii_lowercase)
            .unwrap_or_else(|| t.donor_name.to_ascii_lowercase());
        supporters_set.insert(sup_key.clone());
        let sup_entry = supporter_map.entry(sup_key).or_insert((
            t.donor_name.clone(),
            t.donor_email.clone().unwrap_or_default(),
            0,
            0.0,
        ));
        sup_entry.2 += 1;
        sup_entry.3 += amt;

        let ymd: String = t.created_at.to_string().chars().take(10).collect();
        let day = daily_map.entry(ymd.clone()).or_insert_with(|| DailyPoint {
            date: ymd,
            ..Default::default()
        });
        day.tip_revenue += amt;
        day.tip_count += 1;
    }

    let mut event_revenue = 0.0_f64;
    let mut confirmed_tickets = 0_i64;
    let mut category_map: HashMap<String, (i64, i64, f64)> = HashMap::new();
    let mut zone_utilization = Vec::new();
    let mut event_performance = Vec::new();
    let mut recent_registrations = Vec::new();

    for ev in &events {
        let zones = EventZone::query()
            .filter(EventZone::event_id.eq(ev.id))
            .order_by(EventZone::price)
            .get()
            .await?;
        let regs = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(ev.id) & EventRegistration::status.eq("confirmed"))
            .order_by(EventRegistration::created_at.desc())
            .get()
            .await?;

        let mut ev_rev = 0.0_f64;
        let mut ev_tickets = 0_i64;

        for r in &regs {
            if !ts_in_range(&r.created_at.to_string(), cutoff.as_deref()) {
                continue;
            }
            let amt = dec_to_f64(&r.total_amount);
            let qty = i64::from(r.quantity.max(1));
            ev_rev += amt;
            ev_tickets += qty;
            event_revenue += amt;
            confirmed_tickets += qty;

            let pm = r
                .payment_type
                .clone()
                .filter(|m| !m.is_empty())
                .unwrap_or_else(|| "Midtrans Snap".to_owned());
            let pm_entry = payment_map.entry(pm).or_insert((0, 0.0));
            pm_entry.0 += 1;
            pm_entry.1 += amt;

            let sup_key = r.email.to_ascii_lowercase();
            supporters_set.insert(sup_key.clone());
            let sup_entry = supporter_map
                .entry(sup_key)
                .or_insert((r.name.clone(), r.email.clone(), 0, 0.0));
            sup_entry.2 += 1;
            sup_entry.3 += amt;

            let ymd: String = r.created_at.to_string().chars().take(10).collect();
            let day = daily_map.entry(ymd.clone()).or_insert_with(|| DailyPoint {
                date: ymd,
                ..Default::default()
            });
            day.event_revenue += amt;
            day.ticket_count += qty;

            recent_registrations.push(json!({
                "id": r.id,
                "event_title": ev.title,
                "event_slug": ev.slug,
                "name": r.name,
                "email": r.email,
                "zone_name": r.zone_name,
                "quantity": r.quantity,
                "seat_numbers": r.seat_numbers,
                "total_amount": amt,
                "ticket_code": r.ticket_code,
                "created_at": r.created_at.to_string(),
            }));
        }

        let cat_entry = category_map.entry(ev.category.clone()).or_insert((0, 0, 0.0));
        cat_entry.0 += 1;
        cat_entry.1 += ev_tickets;
        cat_entry.2 += ev_rev;

        for z in zones {
            let cap = z.capacity.unwrap_or(0);
            let occ = if cap > 0 {
                ((f64::from(z.registered_count) / f64::from(cap)) * 100.0).min(100.0)
            } else {
                0.0
            };
            zone_utilization.push(json!({
                "event_title": ev.title,
                "event_slug": ev.slug,
                "zone_name": z.name,
                "seating_type": z.seating_type,
                "price": dec_to_f64(&z.price),
                "registered": z.registered_count,
                "capacity": z.capacity,
                "occupancy_pct": (occ * 10.0).round() / 10.0,
                "badge_color": z.badge_color,
            }));
        }

        let cap = ev.capacity.unwrap_or(0);
        let occ = if cap > 0 {
            ((ev_tickets as f64 / f64::from(cap)) * 100.0).min(100.0)
        } else {
            0.0
        };
        event_performance.push(json!({
            "id": ev.id,
            "title": ev.title,
            "slug": ev.slug,
            "category": ev.category,
            "age_restriction": ev.age_restriction,
            "starts_at": ev.starts_at.to_string(),
            "status": ev.status,
            "capacity": ev.capacity,
            "confirmed_tickets": ev_tickets,
            "occupancy_pct": (occ * 10.0).round() / 10.0,
            "revenue": ev_rev,
        }));
    }

    recent_registrations.sort_by(|a, b| {
        b["created_at"]
            .as_str()
            .unwrap_or_default()
            .cmp(a["created_at"].as_str().unwrap_or_default())
    });
    recent_registrations.truncate(10);

    let mut ledger_income = 0.0_f64;
    let mut ledger_expense = 0.0_f64;
    for tr in &ledger {
        let amt = tr.amount as f64;
        if tr.transaction_type == "income" {
            ledger_income += amt;
        } else {
            ledger_expense += amt;
        }
    }

    let total_clicks: i64 = links.iter().map(|l| i64::from(l.clicks)).sum();
    let published_events = events.iter().filter(|e| e.status == "published").count();
    let combined_revenue = tip_revenue + event_revenue + ledger_income;

    let mut paid_withdrawn = 0.0_f64;
    let mut pending_withdrawal = 0.0_f64;
    for w in &withdrawals {
        let amt = w.amount as f64;
        if w.status == "approved" || w.status == "paid" {
            paid_withdrawn += amt;
        } else if w.status == "pending" {
            pending_withdrawal += amt;
        }
    }
    let withdrawable_balance = (event_revenue + tip_revenue - paid_withdrawn - pending_withdrawal).max(0.0);

    let mut top_supporters: Vec<_> = supporter_map
        .into_values()
        .map(|(name, email, count, total_amount)| {
            json!({ "name": name, "email": email, "count": count, "total_amount": total_amount })
        })
        .collect();
    top_supporters.sort_by(|a, b| {
        b["total_amount"]
            .as_f64()
            .unwrap_or_default()
            .total_cmp(&a["total_amount"].as_f64().unwrap_or_default())
    });
    top_supporters.truncate(8);

    let mut category_breakdown: Vec<_> = category_map
        .into_iter()
        .map(|(category, (events_count, tickets, revenue))| {
            json!({ "category": category, "events_count": events_count, "tickets": tickets, "revenue": revenue })
        })
        .collect();
    category_breakdown.sort_by(|a, b| {
        b["revenue"]
            .as_f64()
            .unwrap_or_default()
            .total_cmp(&a["revenue"].as_f64().unwrap_or_default())
    });

    let payment_breakdown: Vec<_> = payment_map
        .into_iter()
        .map(|(method, (count, amount))| json!({ "method": method, "count": count, "amount": amount }))
        .collect();

    let revenue_trend: Vec<DailyPoint> = daily_map.into_values().collect();
    let recent_tips: Vec<_> = tips
        .iter()
        .take(10)
        .map(|t| {
            json!({
                "id": t.id,
                "donor_name": t.donor_name,
                "donor_email": t.donor_email,
                "amount": t.amount,
                "message": t.message,
                "payment_method": t.payment_type,
                "media_share_url": t.media_url,
                "created_at": t.created_at.to_string(),
            })
        })
        .collect();

    let top_links: Vec<_> = links
        .iter()
        .take(6)
        .map(|l| {
            json!({
                "id": l.id,
                "title": l.title,
                "url": l.url,
                "clicks": l.clicks,
                "is_active": l.expires_at.is_none(),
            })
        })
        .collect();

    let avg_tip = if tips.is_empty() {
        0.0
    } else {
        tip_revenue / (tips.len() as f64)
    };

    Ok(inertia::render(
        "Dashboard/Advanced",
        props! {
            range,
            summary => json!({
                "combined_revenue": combined_revenue,
                "tip_revenue": tip_revenue,
                "event_revenue": event_revenue,
                "ledger_income": ledger_income,
                "ledger_expense": ledger_expense,
                "total_donations": tips.len(),
                "unique_supporters": supporters_set.len(),
                "avg_tip": avg_tip.round(),
                "confirmed_tickets": confirmed_tickets,
                "total_events": events.len(),
                "published_events": published_events,
                "total_links": links.len(),
                "total_clicks": total_clicks,
                "total_products": products.len(),
                "withdrawable_balance": withdrawable_balance,
                "pending_withdrawal": pending_withdrawal,
            }),
            revenue_trend,
            revenue_sources => json!([
                { "name": "Live Stream Tips", "amount": tip_revenue },
                { "name": "Event Tickets", "amount": event_revenue },
                { "name": "Manual Ledger", "amount": ledger_income },
            ]),
            category_breakdown,
            payment_breakdown,
            media_share_breakdown => json!({
                "with_media_count": media_with_count,
                "with_media_amount": media_with_amount,
                "regular_count": media_regular_count,
                "regular_amount": media_regular_amount,
            }),
            top_supporters,
            zone_utilization,
            event_performance,
            top_links,
            recent_tips,
            recent_registrations,
            withdrawals,
            kyc_status => kyc.map(|k| k.status).unwrap_or_else(|| "unverified".to_owned()),
            has_overlay => overlay.is_some(),
            has_payout_account => !payout_accounts.is_empty(),
        },
    ))
}

pub async fn index_page(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let transactions = Transaction::query()
        .filter(Transaction::user_id.eq(user.id))
        .order_by(Transaction::transaction_date.desc())
        .get()
        .await?;
    let mut income = 0_i64;
    let mut expenses = 0_i64;
    for tr in &transactions {
        if tr.transaction_type == "income" {
            income += tr.amount;
        } else {
            expenses += tr.amount;
        }
    }
    Ok(inertia::render(
        "Transactions/Index",
        props! { transactions, income, expenses },
    ))
}

pub async fn store_web(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<LedgerInput>,
) -> laravel::Result<Redirect> {
    let kind = form
        .transaction_type
        .as_deref()
        .or(form.r#type.as_deref())
        .unwrap_or("income");
    let transaction_type = if kind == "expense" { "expense" } else { "income" };
    let note = form.note.or(form.description);
    create!(Transaction {
        user_id: user.id,
        title: form.title,
        transaction_type,
        amount: form.amount.round() as i64,
        category: form.category,
        note,
        transaction_date: laravel::now().date(),
    })
    .await?;
    inertia::flash("status", "Transaksi ledger berhasil dicatat.")?;
    Ok(Redirect::to("/dashboard/transactions"))
}

pub async fn destroy_web(
    Params(id): Params<i64>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let record = Transaction::find(id).await?.or_abort(404)?;
    if record.user_id != user.id {
        return Err(laravel::abort(403));
    }
    record.delete().await?;
    inertia::flash("status", "Transaksi dihapus.")?;
    Ok(Redirect::to("/dashboard/transactions"))
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<serde_json::Value>> {
    let rows = Transaction::query()
        .filter(Transaction::user_id.eq(user.id))
        .order_by(Transaction::transaction_date.desc())
        .get()
        .await?;
    Ok(Json(json!({ "success": true, "data": rows })))
}

pub async fn show(
    Params(id): Params<i64>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Json<serde_json::Value>> {
    let record = Transaction::find(id).await?.or_abort(404)?;
    if record.user_id != user.id {
        return Err(laravel::abort(403));
    }
    Ok(Json(json!({ "success": true, "data": record })))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<LedgerInput>,
) -> laravel::Result<Json<serde_json::Value>> {
    let kind = form
        .transaction_type
        .as_deref()
        .or(form.r#type.as_deref())
        .unwrap_or("income");
    let transaction_type = if kind == "expense" { "expense" } else { "income" };
    let note = form.note.or(form.description);
    let created = create!(Transaction {
        user_id: user.id,
        title: form.title,
        transaction_type,
        amount: form.amount.round() as i64,
        category: form.category,
        note,
        transaction_date: laravel::now().date(),
    })
    .await?;
    Ok(Json(json!({ "success": true, "data": created })))
}

pub async fn update_transaction(
    Params(id): Params<i64>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<LedgerInput>,
) -> laravel::Result<Json<serde_json::Value>> {
    let mut record = Transaction::find(id).await?.or_abort(404)?;
    if record.user_id != user.id {
        return Err(laravel::abort(403));
    }
    let kind = form
        .transaction_type
        .as_deref()
        .or(form.r#type.as_deref())
        .unwrap_or("income");
    let transaction_type = if kind == "expense" { "expense" } else { "income" };
    let note = form.note.or(form.description);
    update!(record {
        title: form.title,
        transaction_type,
        amount: form.amount.round() as i64,
        category: form.category,
        note,
    })
    .await?;
    Ok(Json(json!({ "success": true, "data": record })))
}

pub async fn summary(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<serde_json::Value>> {
    let rows = Transaction::query()
        .filter(Transaction::user_id.eq(user.id))
        .get()
        .await?;
    let mut income = 0.0_f64;
    let mut expense = 0.0_f64;
    for r in rows {
        let amt = r.amount as f64;
        if r.transaction_type == "income" {
            income += amt;
        } else {
            expense += amt;
        }
    }
    Ok(Json(json!({
        "success": true,
        "income": income,
        "expense": expense,
        "net": income - expense,
    })))
}

pub async fn destroy(
    Params(id): Params<i64>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Json<serde_json::Value>> {
    let record = Transaction::find(id).await?.or_abort(404)?;
    if record.user_id != user.id {
        return Err(laravel::abort(403));
    }
    record.delete().await?;
    Ok(Json(json!({ "success": true })))
}
