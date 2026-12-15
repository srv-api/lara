use laravel::model::model;

#[model]
pub struct EventCategory {
    pub id: i64,
    pub name: String,
}
