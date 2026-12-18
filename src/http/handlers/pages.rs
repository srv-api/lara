use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

pub async fn policy() -> Page {
    inertia::render("Public/Content", props! { page => "policy" })
}
pub async fn terms() -> Page {
    inertia::render("Public/Content", props! { page => "terms" })
}
pub async fn refund() -> Page {
    inertia::render("Public/Content", props! { page => "refund" })
}
pub async fn blog() -> Page {
    inertia::render("Blog/Index", props! {})
}
pub async fn blog_show(Params(slug): Params<String>) -> laravel::Result<Page> {
    if !matches!(
        slug.as_str(),
        "cara-mudah-buat-event-di-petcah-com"
            | "tips-sukses-mengelola-event-lari-dan-fun-run"
            | "strategi-check-in-cepat-tanpa-antrean-panjang"
            | "5-aplikasi-event-ticketing-indonesia"
            | "alternatif-loket-com-5-platform-ticketing"
    ) {
        return Err(laravel::abort(404));
    }
    Ok(inertia::render("Blog/Show", props! { slug }))
}
pub async fn docs() -> Page {
    inertia::render("Public/Content", props! { page => "docs" })
}

pub async fn help() -> Page {
    inertia::render("Public/Help", props! {})
}
