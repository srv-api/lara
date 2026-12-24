use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::storage;
use serde_json::{Value, json};

use crate::models::{Link, Product, User};

#[laravel::input]
#[validate(authenticated)]
pub struct NewLink {
    #[validate(required, max_length(100))]
    pub title: String,
    #[transform(lowercase)]
    #[validate(max_length(50))]
    pub slug: Option<String>,
    #[validate(required, url, max_length(2048))]
    pub url: String,
    #[validate(max_length(255))]
    pub description: Option<String>,
    #[validate(image, mimes("jpg", "jpeg", "png", "webp"), max_kilobytes(2048))]
    pub thumbnail: Option<UploadedFile>,
}

async fn unique_slug() -> laravel::Result<String> {
    loop {
        let slug = laravel::str::uuid().to_string().replace('-', "")[..6].to_owned();
        if Link::query()
            .filter(Link::slug.eq(slug.clone()))
            .first()
            .await?
            .is_none()
        {
            return Ok(slug);
        }
    }
}

async fn store_link(user_id: String, input: NewLink) -> laravel::Result<Link> {
    if input.slug.as_deref().is_some_and(|slug| {
        !slug.is_empty()
            && !slug
                .chars()
                .all(|character| character.is_ascii_alphanumeric() || character == '-')
    }) {
        return Err(laravel::abort(422));
    }
    let slug = match input.slug.filter(|slug| !slug.trim().is_empty()) {
        Some(slug) => slug,
        None => unique_slug().await?,
    };
    if Link::query()
        .filter(Link::slug.eq(slug.clone()))
        .first()
        .await?
        .is_some()
    {
        return Err(laravel::abort(422));
    }
    if !input.url.to_ascii_lowercase().starts_with("http://") && !input.url.to_ascii_lowercase().starts_with("https://")
    {
        return Err(laravel::abort(422));
    }
    let thumbnail = match input.thumbnail {
        Some(file) => Some(file.store(&format!("thumbnails/{user_id}")).disk("public").await?),
        None => None,
    };
    create!(Link {
        id: crate::support::ids::next_id("links").await?,
        user_id,
        title: input.title,
        slug,
        url: input.url,
        description: input.description,
        thumbnail,
    })
    .await
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Json<Value>> {
    let links = Link::query()
        .filter(Link::user_id.eq(user.id))
        .order_by(Link::created_at.desc())
        .limit(10)
        .get()
        .await?;

    Ok(Json(json!({ "success": true, "data": links })))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewLink>,
) -> laravel::Result<Json<Value>> {
    let link = store_link(user.id.clone(), input).await?;

    Ok(Json(
        json!({ "success": true, "message": "Link created successfully.", "data": link }),
    ))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, link: Link) -> laravel::Result<Json<Value>> {
    if link.user_id != user.id {
        return Err(laravel::abort(404));
    }

    if let Some(thumbnail) = &link.thumbnail {
        storage::disk("public")?.delete(thumbnail).await?;
    }

    link.delete().await?;
    Ok(Json(
        json!({ "success": true, "message": "Link deleted successfully." }),
    ))
}

pub async fn index_page(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let links = Link::query()
        .filter(Link::user_id.eq(user.id.clone()))
        .order_by(Link::created_at.desc())
        .get()
        .await?;
    let products = Product::query()
        .filter(Product::user_id.eq(user.id.clone()))
        .order_by(Product::created_at.desc())
        .order_by(Product::id.desc())
        .paginate(12)
        .await?;
    Ok(inertia::render("Links/Index", props! { links, products, user }))
}

pub async fn store_browser(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewLink>,
) -> laravel::Result<Redirect> {
    store_link(user.id, input).await?;
    inertia::flash("status", "Tautan berhasil ditambahkan.")?;
    Ok(Redirect::to("/links/create"))
}

pub async fn destroy_browser(Authenticated(user): Authenticated<User>, link: Link) -> laravel::Result<Redirect> {
    if link.user_id != user.id {
        return Err(laravel::abort(404));
    }
    if let Some(thumbnail) = &link.thumbnail {
        storage::disk("public")?.delete(thumbnail).await?;
    }
    link.delete().await?;
    inertia::flash("status", "Tautan berhasil dihapus.")?;
    Ok(Redirect::to("/links/create"))
}
