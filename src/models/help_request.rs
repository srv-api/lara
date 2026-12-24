use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

#[model]
pub struct HelpRequest {
    pub id: String,
    pub user_id: Option<String>,
    pub ticket_code: Option<String>,
    #[serde(skip)]
    pub access_token: Option<String>,
    #[default]
    pub subject: String,
    #[default]
    pub status: String,
    pub name: String,
    pub email: String,
    pub message: String,
    pub image_path: Option<String>,
    pub last_reply_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub replies: HasMany<HelpRequestReply>,
}

#[model]
pub struct HelpRequestReply {
    pub id: String,
    pub help_request_id: String,
    pub user_id: Option<String>,
    #[default]
    pub sender_type: String,
    pub sender_name: String,
    pub message: String,
    pub image_path: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub help_request: BelongsTo<HelpRequest>,
}
