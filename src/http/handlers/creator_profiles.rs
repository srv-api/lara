use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Link, Product, User};

#[derive(Serialize)]
struct CreatorProfile {
    name: String,
    creator: Option<String>,
    avatar: Option<String>,
    theme: String,
    button_shape: String,
    custom_bg_color: Option<String>,
    custom_btn_color: Option<String>,
    custom_btn_text_color: Option<String>,
    instagram: Option<String>,
    tiktok: Option<String>,
    website: Option<String>,
}

#[derive(Serialize)]
struct PublicLink {
    id: String,
    title: String,
    url: String,
    description: Option<String>,
    thumbnail: Option<String>,
}

#[derive(Serialize)]
struct PublicProduct {
    id: String,
    name: String,
    price: String,
    description: Option<String>,
    image: Option<String>,
    url: Option<String>,
    button_text: String,
}

pub async fn show(Params(slug): Params<String>) -> laravel::Result<Response> {
    let normalized_slug = slug.to_ascii_lowercase();
    let user = User::query().filter(User::name.eq(normalized_slug)).first().await?;

    let user = match user {
        Some(user) => user,
        None => {
            let link = Link::query().filter(Link::slug.eq(slug)).first().await?.or_abort(404)?;
            let user = User::find(link.user_id).await?.or_abort(404)?;
            let canonical = user
                .name
                .chars()
                .filter(char::is_ascii_alphanumeric)
                .flat_map(char::to_lowercase)
                .collect::<String>();
            return Ok(Redirect::to(format!("/{canonical}")).into_response());
        }
    };

    let links = Link::query()
        .filter(Link::user_id.eq(user.id.clone()))
        .order_by(Link::created_at.desc())
        .get()
        .await?
        .into_iter()
        .map(|link| PublicLink {
            id: link.id,
            title: link.title,
            url: link.url,
            description: link.description,
            thumbnail: link.thumbnail,
        })
        .collect::<Vec<_>>();

    let products = Product::query()
        .filter(Product::user_id.eq(user.id.clone()) & Product::is_active.eq(true))
        .order_by(Product::created_at.desc())
        .get()
        .await?
        .into_iter()
        .map(|product| PublicProduct {
            id: product.id,
            name: product.name,
            price: product.price.to_string(),
            description: product.description,
            image: product.image,
            url: product.url,
            button_text: product.button_text,
        })
        .collect::<Vec<_>>();

    let profile = CreatorProfile {
        name: user.name,
        creator: user.creator,
        avatar: user.avatar,
        theme: user.theme,
        button_shape: user.button_shape,
        custom_bg_color: user.custom_bg_color,
        custom_btn_color: user.custom_btn_color,
        custom_btn_text_color: user.custom_btn_text_color,
        instagram: user.instagram,
        tiktok: user.tiktok,
        website: user.website,
    };

    Ok(inertia::render("CreatorProfile", props! { profile, links, products }).into_response())
}
