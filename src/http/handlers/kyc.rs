use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{User, UserKyc};

#[derive(Serialize)]
struct KycState {
    id: String,
    full_name: String,
    status: String,
    rejection_reason: Option<String>,
    has_ktp: bool,
    has_npwp: bool,
    has_face: bool,
}

#[laravel::input]
#[validate(authenticated)]
pub struct KycForm {
    #[validate(required, max_length(120))]
    pub full_name: String,
    #[validate(required, max_length(20))]
    pub nik: String,
    #[validate(required, file, mimes("jpg", "jpeg", "png", "webp", "pdf"), max_kilobytes(4096))]
    pub ktp_file: UploadedFile,
    #[validate(required, max_length(20))]
    pub npwp_number: String,
    #[validate(required, file, mimes("jpg", "jpeg", "png", "webp", "pdf"), max_kilobytes(4096))]
    pub npwp_file: UploadedFile,
    #[validate(required, image, mimes("jpg", "jpeg", "png", "webp"), max_kilobytes(4096))]
    pub face_file: UploadedFile,
    #[validate(max_length(30))]
    pub phone: Option<String>,
    #[validate(max_length(500))]
    pub address: Option<String>,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let record = UserKyc::query().filter(UserKyc::user_id.eq(user.id)).first().await?;
    let kyc = record.map(|value| KycState {
        id: value.id,
        full_name: value.full_name,
        status: value.status,
        rejection_reason: value.rejection_reason,
        has_ktp: !value.ktp_path.is_empty(),
        has_npwp: !value.npwp_path.is_empty(),
        has_face: value.face_path.is_some(),
    });
    let is_admin = user.role == "superadmin";
    Ok(inertia::render("Kyc/Index", props! { kyc, is_admin }))
}

pub async fn store(Authenticated(user): Authenticated<User>, Valid(form): Valid<KycForm>) -> laravel::Result<Redirect> {
    let existing = UserKyc::query().filter(UserKyc::user_id.eq(user.id.clone())).first().await?;
    if existing
        .as_ref()
        .is_some_and(|value| value.status == "pending" || value.status == "approved")
    {
        return Err(laravel::abort(409));
    }
    let nik = form.nik.chars().filter(|c| c.is_ascii_digit()).collect::<String>();
    let npwp = form
        .npwp_number
        .chars()
        .filter(|c| c.is_ascii_digit())
        .collect::<String>();
    if nik.len() != 16 || !(15..=16).contains(&npwp.len()) {
        return Err(laravel::abort(422));
    }
    if let Some(other) = UserKyc::query().filter(UserKyc::nik.eq(nik.clone())).first().await? {
        if existing.as_ref().map(|value| value.id.as_str()) != Some(other.id.as_str()) {
            return Err(laravel::abort(422));
        }
    }
    if let Some(other) = UserKyc::query()
        .filter(UserKyc::npwp_number.eq(npwp.clone()))
        .first()
        .await?
    {
        if existing.as_ref().map(|value| value.id.as_str()) != Some(other.id.as_str()) {
            return Err(laravel::abort(422));
        }
    }
    let directory = format!("kyc/{}", user.id);
    let ktp_path = form.ktp_file.store(&directory).disk("local").await?;
    let npwp_path = form.npwp_file.store(&directory).disk("local").await?;
    let face_path = form.face_file.store(&directory).disk("local").await?;
    if let Some(mut record) = existing {
        update!(record {
            full_name: form.full_name,
            nik,
            ktp_path,
            npwp_number: npwp,
            npwp_path,
            face_path: Some(face_path),
            phone: form.phone,
            address: form.address,
            status: "pending",
            rejection_reason: None::<String>,
            reviewed_by: None::<String>,
            submitted_at: Some(laravel::now()),
            reviewed_at: None::<laravel::time::Timestamp>
        })
        .await?;
    } else {
        create!(UserKyc {
            id: crate::support::ids::next_id("user_kycs").await?,
            user_id: user.id.clone(),
            full_name: form.full_name,
            nik,
            ktp_path,
            npwp_number: npwp,
            npwp_path,
            face_path: Some(face_path),
            phone: form.phone,
            address: form.address,
            status: "pending",
            submitted_at: Some(laravel::now())
        })
        .await?;
    }
    inertia::flash("status", "Dokumen verifikasi terkirim untuk ditinjau.")?;
    Ok(Redirect::to("/kyc"))
}

pub async fn review(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    if user.role != "superadmin" {
        return Err(laravel::abort(403));
    }
    let records = UserKyc::query()
        .filter(UserKyc::status.eq("pending"))
        .order_by(UserKyc::created_at)
        .limit(100)
        .get()
        .await?;
    Ok(inertia::render("Kyc/Review", props! { records }))
}

pub async fn approve(Params(id): Params<String>, Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    if user.role != "superadmin" {
        return Err(laravel::abort(403));
    }
    let mut record = UserKyc::find(id).await?.or_abort(404)?;
    update!(record {
        status: "approved",
        reviewed_by: Some(user.id),
        rejection_reason: None::<String>,
        reviewed_at: Some(laravel::now())
    })
    .await?;
    Ok(Redirect::to("/kyc/review"))
}

#[laravel::input]
#[validate(authenticated)]
pub struct RejectForm {
    #[validate(required, max_length(1000))]
    pub reason: String,
}

pub async fn reject(
    Params(id): Params<String>,
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<RejectForm>,
) -> laravel::Result<Redirect> {
    if user.role != "superadmin" {
        return Err(laravel::abort(403));
    }
    let mut record = UserKyc::find(id).await?.or_abort(404)?;
    update!(record {
        status: "rejected",
        reviewed_by: Some(user.id),
        rejection_reason: Some(form.reason),
        reviewed_at: Some(laravel::now())
    })
    .await?;
    Ok(Redirect::to("/kyc/review"))
}

pub async fn document(
    Params((id, kind)): Params<(String, String)>,
    Authenticated(user): Authenticated<User>,
) -> laravel::Result<Response> {
    let record = UserKyc::find(id).await?.or_abort(404)?;
    if record.user_id != user.id && user.role != "superadmin" {
        return Err(laravel::abort(403));
    }
    let path = match kind.as_str() {
        "ktp" => record.ktp_path,
        "npwp" => record.npwp_path,
        "face" => record.face_path.ok_or_else(|| laravel::abort(404))?,
        _ => return Err(laravel::abort(404)),
    };
    let bytes = laravel::storage::disk("local")?.get(&path).await?;
    Ok(Response::new(bytes).with_headers([
        ("Content-Type", "application/octet-stream"),
        ("X-Content-Type-Options", "nosniff"),
        ("Content-Disposition", "attachment"),
    ]))
}
