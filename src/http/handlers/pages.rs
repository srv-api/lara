use laravel::inertia::{self, Page, props};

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
pub async fn blog_show() -> Page {
    inertia::render("Blog/Show", props! {})
}
pub async fn overlays() -> Page {
    inertia::render("Public/Content", props! { page => "overlays" })
}
pub async fn docs() -> Page {
    inertia::render("Public/Content", props! { page => "docs" })
}
