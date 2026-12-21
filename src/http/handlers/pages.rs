use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::{BlogPost, CmsPage};

async fn render_cms(slug: &str) -> Page {
    let cms_page = CmsPage::query()
        .filter(CmsPage::slug.eq(slug) & CmsPage::is_published.eq(true))
        .first()
        .await
        .ok()
        .flatten();
    inertia::render("Public/Content", props! { page => slug, cmsPage => cms_page })
}

pub async fn policy() -> Page {
    render_cms("policy").await
}
pub async fn terms() -> Page {
    render_cms("terms").await
}
pub async fn refund() -> Page {
    render_cms("refund").await
}
pub async fn blog() -> Page {
    let has_db_articles = BlogPost::query().count().await.unwrap_or(0) > 0;
    let posts = BlogPost::query()
        .filter(BlogPost::is_published.eq(true))
        .order_by(BlogPost::sort_order.asc())
        .order_by(BlogPost::id.desc())
        .get()
        .await
        .unwrap_or_default();
    inertia::render(
        "Blog/Index",
        props! { dbArticles => posts, hasDbArticles => has_db_articles },
    )
}
pub async fn blog_show(Params(slug): Params<String>) -> laravel::Result<Page> {
    let post = BlogPost::query()
        .filter(BlogPost::slug.eq(&slug))
        .first()
        .await
        .ok()
        .flatten();

    if let Some(article) = post {
        if !article.is_published {
            return Err(laravel::abort(404));
        }
        return Ok(inertia::render("Blog/Show", props! { slug, dbArticle => Some(article) }));
    }

    let has_db_articles = BlogPost::query().count().await.unwrap_or(0) > 0;
    if has_db_articles
        || !matches!(
            slug.as_str(),
            "cara-mudah-buat-event-di-petcah-com"
                | "tips-sukses-mengelola-event-lari-dan-fun-run"
                | "strategi-check-in-cepat-tanpa-antrean-panjang"
                | "5-aplikasi-event-ticketing-indonesia"
                | "alternatif-loket-com-5-platform-ticketing"
        )
    {
        return Err(laravel::abort(404));
    }
    Ok(inertia::render(
        "Blog/Show",
        props! { slug, dbArticle => Option::<BlogPost>::None },
    ))
}
pub async fn docs() -> Page {
    render_cms("docs").await
}

pub async fn help() -> Page {
    inertia::render("Public/Help", props! {})
}
