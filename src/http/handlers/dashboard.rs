use std::collections::HashSet;

use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;
use serde_json::json;

use crate::models::{Event, EventRegistration, EventWithdrawal, Link, Product, Tip, Transaction, User, UserKyc};
use crate::services::xlsx::{CellValue, Worksheet, build_workbook};

#[derive(Serialize)]
struct DashboardRecentReg {
    id: i64,
    event_title: String,
    event_slug: String,
    name: String,
    email: String,
    zone_name: Option<String>,
    quantity: i32,
    total_amount: f64,
    ticket_code: String,
    created_at: String,
}

#[laravel::query]
pub struct ExportQuery {
    #[default]
    pub range: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct VerifyTicketInput {
    #[validate(required, max_length(60))]
    pub ticket_code: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct WithdrawalInput {
    pub event_id: Option<i64>,
    #[validate(min_value(10000))]
    pub amount: f64,
    #[validate(required, max_length(100))]
    pub bank_name: String,
    #[validate(required, max_length(50))]
    pub account_number: String,
    #[validate(required, max_length(120))]
    pub account_holder: String,
    #[validate(max_length(255))]
    pub notes: Option<String>,
}

fn dec_to_f64(value: &Decimal) -> f64 {
    value.to_string().parse::<f64>().unwrap_or_default()
}

pub(crate) fn range_cutoff_prefix(range: &str) -> Option<String> {
    let days = match range {
        "7d" => 7_i64,
        "30d" => 30_i64,
        "90d" => 90_i64,
        _ => return None,
    };
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or_default()
        - days * 86_400;
    let z = secs.div_euclid(86_400) + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + i64::from(m <= 2);
    Some(format!("{year:04}-{m:02}-{d:02}"))
}

pub(crate) fn ts_in_range(ts_str: &str, cutoff_ymd: Option<&str>) -> bool {
    let Some(cutoff) = cutoff_ymd else {
        return true;
    };
    let item_ymd: String = ts_str.chars().take(10).collect();
    item_ymd.as_str() >= cutoff
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let events = Event::query()
        .filter(Event::user_id.eq(user.id))
        .order_by(Event::created_at.desc())
        .get()
        .await?;

    let links_count = Link::query().filter(Link::user_id.eq(user.id)).count().await?;
    let products_count = Product::query().filter(Product::user_id.eq(user.id)).count().await?;

    let mut supporters: HashSet<String> = HashSet::new();
    let mut all_regs: Vec<DashboardRecentReg> = Vec::new();
    let mut total_event_revenue: f64 = 0.0;
    let mut confirmed_tickets_count: i64 = 0;

    for ev in &events {
        let regs = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(ev.id) & EventRegistration::status.eq("confirmed"))
            .order_by(EventRegistration::created_at.desc())
            .get()
            .await?;
        for r in regs {
            let amt = dec_to_f64(&r.total_amount);
            total_event_revenue += amt;
            confirmed_tickets_count += i64::from(r.quantity.max(1));
            supporters.insert(r.email.to_ascii_lowercase());
            all_regs.push(DashboardRecentReg {
                id: r.id,
                event_title: ev.title.clone(),
                event_slug: ev.slug.clone(),
                name: r.name,
                email: r.email,
                zone_name: r.zone_name,
                quantity: r.quantity,
                total_amount: amt,
                ticket_code: r.ticket_code,
                created_at: r.created_at.to_string(),
            });
        }
    }
    all_regs.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    all_regs.truncate(8);

    let total_pendapatan = total_event_revenue;

    Ok(inertia::render(
        "Dashboard/Index",
        props! {
            stats => json!({
                "total_dukungan": confirmed_tickets_count,
                "total_event_revenue": total_event_revenue,
                "total_pendapatan": total_pendapatan,
                "jumlah_pendukung": supporters.len(),
                "confirmed_tickets_count": confirmed_tickets_count,
                "events_count": events.len(),
                "links_count": links_count,
                "products_count": products_count,
            }),
            recent_registrations => all_regs,
        },
    ))
}

pub async fn export(
    Authenticated(user): Authenticated<User>,
    Query(query): Query<ExportQuery>,
) -> laravel::Result<Response> {
    let range = match query.range.as_str() {
        "7d" | "30d" | "90d" | "all" => query.range.clone(),
        _ => "all".to_owned(),
    };
    let cutoff = range_cutoff_prefix(&range);

    let tips: Vec<Tip> = Tip::query()
        .filter(Tip::user_id.eq(user.id))
        .order_by(Tip::created_at.desc())
        .get()
        .await?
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

    let ledger: Vec<Transaction> = Transaction::query()
        .filter(Transaction::user_id.eq(user.id))
        .order_by(Transaction::transaction_date.desc())
        .get()
        .await?;

    let mut settled_tip_sum = 0_i64;
    let mut settled_tip_count = 0_i64;
    let mut tip_rows = vec![vec![
        CellValue::from("Tanggal"),
        CellValue::from("Order ID"),
        CellValue::from("Nama Pendukung"),
        CellValue::from("Email"),
        CellValue::from("Nominal (IDR)"),
        CellValue::from("Metode"),
        CellValue::from("Pesan"),
        CellValue::from("Media Share"),
        CellValue::from("Status"),
    ]];
    for tip in &tips {
        if tip.status == "settlement" {
            settled_tip_sum += i64::from(tip.amount);
            settled_tip_count += 1;
        }
        tip_rows.push(vec![
            CellValue::from(tip.created_at.to_string()),
            CellValue::from(tip.order_id.clone()),
            CellValue::from(tip.donor_name.clone()),
            CellValue::from(tip.donor_email.clone().unwrap_or_default()),
            CellValue::from(i64::from(tip.amount)),
            CellValue::from(tip.payment_type.clone()),
            CellValue::from(tip.message.clone().unwrap_or_default()),
            CellValue::from(tip.media_url.clone().unwrap_or_default()),
            CellValue::from(tip.status.clone()),
        ]);
    }

    let mut event_rows = vec![vec![
        CellValue::from("Judul Event"),
        CellValue::from("Kategori"),
        CellValue::from("Batas Usia"),
        CellValue::from("Mode Kursi"),
        CellValue::from("Kapasitas"),
        CellValue::from("Tiket Terkonfirmasi"),
        CellValue::from("Okupansi (%)"),
        CellValue::from("Harga Dasar"),
        CellValue::from("Pendapatan Terkonfirmasi"),
        CellValue::from("Status"),
    ]];

    let mut reg_rows = vec![vec![
        CellValue::from("Tanggal Daftar"),
        CellValue::from("Event"),
        CellValue::from("Nama Peserta"),
        CellValue::from("Email"),
        CellValue::from("No HP"),
        CellValue::from("Zona / Sitter"),
        CellValue::from("Qty"),
        CellValue::from("Nomor Kursi"),
        CellValue::from("Total (IDR)"),
        CellValue::from("Kode Tiket"),
        CellValue::from("Status Pembayaran"),
        CellValue::from("Status"),
        CellValue::from("Check-in"),
    ]];

    let mut confirmed_event_revenue = 0.0_f64;
    let mut confirmed_tickets_total = 0_i64;

    for ev in &events {
        let regs = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(ev.id))
            .order_by(EventRegistration::created_at.desc())
            .get()
            .await?;

        let mut ev_rev = 0.0_f64;
        let mut ev_qty = 0_i64;
        for r in &regs {
            let in_range = ts_in_range(&r.created_at.to_string(), cutoff.as_deref());
            if in_range && r.status == "confirmed" {
                let amt = dec_to_f64(&r.total_amount);
                ev_rev += amt;
                ev_qty += i64::from(r.quantity.max(1));
                confirmed_event_revenue += amt;
                confirmed_tickets_total += i64::from(r.quantity.max(1));
            }
            if in_range {
                let seats = r
                    .seat_numbers
                    .as_deref()
                    .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
                    .map(|s| s.join(", "))
                    .unwrap_or_default();
                reg_rows.push(vec![
                    CellValue::from(r.created_at.to_string()),
                    CellValue::from(ev.title.clone()),
                    CellValue::from(r.name.clone()),
                    CellValue::from(r.email.clone()),
                    CellValue::from(r.phone.clone().unwrap_or_default()),
                    CellValue::from(r.zone_name.clone().unwrap_or_else(|| "Reguler".to_owned())),
                    CellValue::from(i64::from(r.quantity)),
                    CellValue::from(seats),
                    CellValue::from(dec_to_f64(&r.total_amount)),
                    CellValue::from(r.ticket_code.clone()),
                    CellValue::from(r.payment_status.clone()),
                    CellValue::from(r.status.clone()),
                    CellValue::from(r.checked_in_at.map(|d| d.to_string()).unwrap_or_else(|| "-".to_owned())),
                ]);
            }
        }

        let cap = ev.capacity.unwrap_or(0);
        let occ = if cap > 0 {
            ((ev_qty as f64 / f64::from(cap)) * 100.0).min(100.0)
        } else {
            0.0
        };
        event_rows.push(vec![
            CellValue::from(ev.title.clone()),
            CellValue::from(ev.category.clone()),
            CellValue::from(ev.age_restriction.clone()),
            CellValue::from(ev.seating_mode.clone()),
            CellValue::from(i64::from(cap)),
            CellValue::from(ev_qty),
            CellValue::from((occ * 10.0).round() / 10.0),
            CellValue::from(dec_to_f64(&ev.ticket_price)),
            CellValue::from(ev_rev),
            CellValue::from(ev.status.clone()),
        ]);
    }

    let mut link_clicks_total = 0_i64;
    let mut link_ledger_rows = vec![vec![
        CellValue::from("Tipe"),
        CellValue::from("Judul / Keterangan"),
        CellValue::from("URL / Kategori"),
        CellValue::from("Nilai / Klik"),
        CellValue::from("Status / Tanggal"),
    ]];
    for l in &links {
        link_clicks_total += i64::from(l.clicks);
        link_ledger_rows.push(vec![
            CellValue::from("Shortlink"),
            CellValue::from(l.title.clone()),
            CellValue::from(l.url.clone()),
            CellValue::from(i64::from(l.clicks)),
            CellValue::from(if l.expires_at.is_some() { "Terbatas" } else { "Aktif" }),
        ]);
    }
    for tr in &ledger {
        link_ledger_rows.push(vec![
            CellValue::from(format!("Ledger ({})", tr.transaction_type)),
            CellValue::from(tr.title.clone()),
            CellValue::from(tr.category.clone().unwrap_or_default()),
            CellValue::from(tr.amount),
            CellValue::from(tr.transaction_date.to_string()),
        ]);
    }

    let summary_rows = vec![
        vec![CellValue::from("Metrik"), CellValue::from("Nilai")],
        vec![
            CellValue::from("Creator"),
            CellValue::from(user.creator.unwrap_or(user.name)),
        ],
        vec![CellValue::from("Periode Filter"), CellValue::from(range.clone())],
        vec![
            CellValue::from("Total Pendapatan Gabungan (IDR)"),
            CellValue::from(settled_tip_sum as f64 + confirmed_event_revenue),
        ],
        vec![
            CellValue::from("Pendapatan Tip (IDR)"),
            CellValue::from(settled_tip_sum),
        ],
        vec![CellValue::from("Jumlah Tip Sukses"), CellValue::from(settled_tip_count)],
        vec![
            CellValue::from("Pendapatan Event (IDR)"),
            CellValue::from(confirmed_event_revenue),
        ],
        vec![
            CellValue::from("Tiket Event Terkonfirmasi"),
            CellValue::from(confirmed_tickets_total),
        ],
        vec![CellValue::from("Jumlah Event"), CellValue::from(events.len() as i64)],
        vec![CellValue::from("Total Shortlink"), CellValue::from(links.len() as i64)],
        vec![
            CellValue::from("Total Klik Shortlink"),
            CellValue::from(link_clicks_total),
        ],
    ];

    let xlsx_bytes = build_workbook(&[
        Worksheet::new("Ringkasan", summary_rows),
        Worksheet::new("Riwayat Tip", tip_rows),
        Worksheet::new("Performa Event", event_rows),
        Worksheet::new("Pendaftar Event", reg_rows),
        Worksheet::new("Shortlink & Ledger", link_ledger_rows),
    ]);

    let filename = format!("petcah-advanced-dashboard-{range}.xlsx");
    Ok(Response::new(xlsx_bytes).with_headers([
        (
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".to_owned(),
        ),
        ("Content-Disposition", format!("attachment; filename=\"{filename}\"")),
    ]))
}

pub async fn registrations(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let events = Event::query().filter(Event::user_id.eq(user.id)).get().await?;
    let mut rows = Vec::new();
    for ev in &events {
        let regs = EventRegistration::query()
            .filter(EventRegistration::event_id.eq(ev.id))
            .order_by(EventRegistration::created_at.desc())
            .get()
            .await?;
        for r in regs {
            rows.push(json!({
                "id": r.id,
                "event_id": ev.id,
                "event_title": ev.title,
                "event_slug": ev.slug,
                "name": r.name,
                "email": r.email,
                "zone_name": r.zone_name,
                "quantity": r.quantity,
                "total_amount": dec_to_f64(&r.total_amount),
                "ticket_code": r.ticket_code,
                "seat_numbers": r.seat_numbers,
                "status": r.status,
                "payment_status": r.payment_status,
                "checked_in_at": r.checked_in_at,
                "created_at": r.created_at,
            }));
        }
    }
    let withdrawals = EventWithdrawal::query()
        .filter(EventWithdrawal::user_id.eq(user.id))
        .order_by(EventWithdrawal::created_at.desc())
        .get()
        .await?;
    Ok(inertia::render(
        "Dashboard/Registrations",
        props! { registrations => rows, withdrawals },
    ))
}

pub async fn verify_registration(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<VerifyTicketInput>,
) -> laravel::Result<Json<serde_json::Value>> {
    let lookup = form.ticket_code.trim().to_owned();
    let reg = if let Some(found) = EventRegistration::query()
        .filter(EventRegistration::ticket_code.eq(lookup.clone()))
        .first()
        .await?
    {
        found
    } else {
        let user_events = Event::query().filter(Event::user_id.eq(user.id)).get().await?;
        let mut matched = None;
        'outer: for ev in user_events {
            let regs = EventRegistration::query()
                .filter(EventRegistration::event_id.eq(ev.id))
                .get()
                .await?;
            for r in regs {
                if r.ticket_codes
                    .as_deref()
                    .and_then(|raw| serde_json::from_str::<Vec<String>>(raw).ok())
                    .is_some_and(|codes| codes.iter().any(|c| c.eq_ignore_ascii_case(&lookup)))
                {
                    matched = Some(r);
                    break 'outer;
                }
            }
        }
        let Some(found) = matched else {
            return Ok(Json(
                json!({ "success": false, "message": "Kode tiket tidak ditemukan." }),
            ));
        };
        found
    };
    let Some(event) = Event::find(reg.event_id).await? else {
        return Ok(Json(json!({ "success": false, "message": "Event tidak ditemukan." })));
    };
    if event.user_id != user.id {
        return Err(laravel::abort(403));
    }
    Ok(Json(json!({
        "success": true,
        "registration": reg,
        "event_title": event.title,
    })))
}

pub async fn check_in_registration(
    Params(id): Params<i64>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Redirect> {
    let mut reg = EventRegistration::find(id).await?.or_abort(404)?;
    let event = Event::find(reg.event_id).await?.or_abort(404)?;
    if event.user_id != user.id {
        return Err(laravel::abort(403));
    }
    let next = if reg.checked_in_at.is_some() {
        None
    } else {
        Some(laravel::now())
    };
    update!(reg { checked_in_at: next }).await?;
    inertia::flash("status", "Status check-in diperbarui.")?;
    Ok(Redirect::to("/dashboard/advanced/registrations"))
}

pub async fn request_withdrawal(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<WithdrawalInput>,
) -> laravel::Result<Redirect> {
    if !form.amount.is_finite() || !(10_000.0..=1_000_000_000.0).contains(&form.amount) {
        invalid!(amount => "Nominal penarikan tidak valid (minimal Rp 10.000).");
    }

    let kyc_approved = user.role == "superadmin"
        || UserKyc::query()
            .filter(UserKyc::user_id.eq(user.id) & UserKyc::status.eq("approved"))
            .first()
            .await?
            .is_some();
    if !kyc_approved {
        inertia::flash(
            "error",
            "Verifikasi KYC Anda harus disetujui sebelum melakukan penarikan dana.",
        )?;
        return Ok(Redirect::to("/kyc"));
    }

    let event_id = if let Some(eid) = form.event_id {
        let event = Event::find(eid).await?.or_abort(404)?;
        if event.user_id != user.id {
            return Err(laravel::abort(403));
        }
        event.id
    } else {
        Event::query()
            .filter(Event::user_id.eq(user.id))
            .order_by(Event::created_at.desc())
            .first()
            .await?
            .map(|e| e.id)
            .unwrap_or(0)
    };

    let requested_amount = form.amount.round() as i64;
    let created = db::transaction(async |_| {
        let user_events = Event::query()
            .filter(Event::user_id.eq(user.id))
            .lock_for_update()
            .get()
            .await?;

        let mut total_earned: i64 = 0;
        let settled_tips = Tip::query()
            .filter(Tip::user_id.eq(user.id) & Tip::status.eq("settlement"))
            .get()
            .await?;
        for tip in settled_tips {
            total_earned = total_earned.saturating_add(i64::from(tip.amount));
        }

        for ev in &user_events {
            let regs = EventRegistration::query()
                .filter(EventRegistration::event_id.eq(ev.id) & EventRegistration::status.eq("confirmed"))
                .get()
                .await?;
            for reg in regs {
                if matches!(reg.payment_status.as_str(), "paid" | "free") {
                    total_earned = total_earned.saturating_add(dec_to_f64(&reg.total_amount).round() as i64);
                }
            }
        }

        let existing_withdrawals = EventWithdrawal::query()
            .filter(EventWithdrawal::user_id.eq(user.id))
            .lock_for_update()
            .get()
            .await?;
        let reserved_or_paid: i64 = existing_withdrawals
            .iter()
            .filter(|w| !matches!(w.status.as_str(), "rejected" | "cancelled" | "failed"))
            .map(|w| w.amount)
            .fold(0_i64, i64::saturating_add);

        let available_balance = total_earned.saturating_sub(reserved_or_paid);
        if requested_amount > available_balance {
            return Ok(false);
        }

        create!(EventWithdrawal {
            user_id: user.id,
            event_id,
            amount: requested_amount,
            bank_provider: form.bank_name.trim().to_owned(),
            bank_account_identifier: form.account_number.trim().to_owned(),
            bank_account_name: form.account_holder.trim().to_owned(),
            admin_note: form.notes,
            status: "pending",
        })
        .await?;

        Ok(true)
    })
    .await?;

    if !created {
        invalid!(amount => "Saldo tersedia tidak mencukupi untuk jumlah penarikan tersebut.");
    }

    inertia::flash("status", "Permintaan penarikan dana telah diajukan.")?;
    Ok(Redirect::to("/dashboard/advanced"))
}
