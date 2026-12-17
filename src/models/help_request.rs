use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct HelpRequest {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub message: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
