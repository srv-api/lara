use laravel::model::model;

#[model]
pub struct EventCategory {
    pub id: String,
    pub name: String,
}
