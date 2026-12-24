use crate::models::{Product, User};
use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia;
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::storage;

#[laravel::input]
#[validate(authenticated)]
pub struct NewProduct {
    #[validate(required, max_length(150))]
    pub name: String,
    #[validate(required, max_length(20))]
    pub price: String,
    #[validate(max_length(500))]
    pub description: Option<String>,
    #[validate(url, max_length(2048))]
    pub url: Option<String>,
    #[validate(max_length(50))]
    pub button_text: Option<String>,
    #[validate(image, mimes("jpg", "jpeg", "png", "webp"), max_kilobytes(3072))]
    pub image: Option<UploadedFile>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<NewProduct>,
) -> laravel::Result<Redirect> {
    let price = form.price.parse::<Decimal>().map_err(|_| laravel::abort(422))?;
    if price < Decimal::from(0u32) || price > Decimal::from(999_999_999_999u64) {
        return Err(laravel::abort(422));
    }
    if form.url.as_deref().is_some_and(|url| {
        let normalized = url.to_ascii_lowercase();
        !normalized.starts_with("https://") && !normalized.starts_with("http://")
    }) {
        return Err(laravel::abort(422));
    }
    let image = match form.image {
        Some(image) => Some(image.store(&format!("products/{}", user.id)).disk("public").await?),
        None => None,
    };
    create!(Product {
        id: crate::support::ids::next_id("products").await?,
        user_id: user.id.clone(),
        name: form.name,
        price,
        description: form.description,
        image,
        url: form.url,
        button_text: form
            .button_text
            .filter(|text| !text.trim().is_empty())
            .unwrap_or_else(|| "Beli Sekarang".to_owned()),
        is_active: true,
    })
    .await?;
    inertia::flash("status", "Produk berhasil ditambahkan.")?;
    Ok(Redirect::to("/links/create"))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, product: Product) -> laravel::Result<Redirect> {
    if product.user_id != user.id {
        return Err(laravel::abort(404));
    }
    if let Some(image) = &product.image {
        storage::disk("public")?.delete(image).await?;
    }
    product.delete().await?;
    inertia::flash("status", "Produk berhasil dihapus.")?;
    Ok(Redirect::to("/links/create"))
}

pub async fn toggle(Authenticated(user): Authenticated<User>, mut product: Product) -> laravel::Result<Redirect> {
    if product.user_id != user.id {
        return Err(laravel::abort(404));
    }
    let is_active = !product.is_active;
    update!(product { is_active }).await?;
    inertia::flash(
        "status",
        if is_active {
            "Produk diaktifkan."
        } else {
            "Produk dinonaktifkan."
        },
    )?;
    Ok(Redirect::to("/links/create"))
}
