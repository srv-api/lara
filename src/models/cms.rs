use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct BlogPost {
    pub id: String,
    pub slug: String,
    #[default]
    pub category: String,
    pub title: String,
    pub excerpt: String,
    pub content: String,
    pub image_url: Option<String>,
    #[default]
    pub read_time: String,
    #[default]
    pub published_label: String,
    #[default]
    pub is_published: bool,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct CmsPage {
    pub id: String,
    pub slug: String,
    pub title: String,
    pub intro: String,
    pub content: String,
    pub updated_label: Option<String>,
    #[default]
    pub is_published: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
