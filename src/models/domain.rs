use laravel::auth::{Access, policy};
use laravel::model::model;
use laravel::numeric::Decimal;
use laravel::time::Timestamp;
use serde_json::Value;

use crate::models::User;

#[model]
pub struct Link {
    pub id: String,
    pub user_id: String,
    pub title: String,
    pub slug: String,
    pub url: String,
    pub description: Option<String>,
    pub thumbnail: Option<String>,
    pub expires_at: Option<Timestamp>,
    #[default]
    pub clicks: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct Product {
    pub id: String,
    pub user_id: String,
    pub name: String,
    pub price: Decimal,
    pub description: Option<String>,
    pub image: Option<String>,
    pub url: Option<String>,
    #[default]
    pub button_text: String,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct Transaction {
    pub id: String,
    pub user_id: String,
    #[column("type")]
    pub transaction_type: String,
    pub title: String,
    pub category: Option<String>,
    pub amount: i64,
    pub transaction_date: laravel::time::civil::Date,
    pub note: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct PaymentAccount {
    pub id: String,
    pub user_id: String,
    #[column("type")]
    pub account_type: String,
    pub provider: Option<String>,
    pub account_identifier: String,
    pub account_name: Option<String>,
    #[default]
    pub is_primary: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct Subscription {
    pub id: String,
    pub user_id: String,
    #[default]
    pub plan_name: String,
    pub amount: Decimal,
    #[default]
    pub currency: String,
    #[default]
    pub status: String,
    #[default]
    pub payment_gateway: String,
    pub payer_id: Option<String>,
    pub payer_email: Option<String>,
    pub payment_details: Option<Value>,
    pub starts_at: Option<Timestamp>,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct CommunityPost {
    pub id: String,
    pub user_id: String,
    pub title: String,
    pub slug: String,
    pub body: String,
    #[default]
    pub category: String,
    #[default]
    pub score: i32,
    #[default]
    pub upvotes_count: i32,
    #[default]
    pub downvotes_count: i32,
    #[default]
    pub comments_count: i32,
    #[default]
    pub views_count: i32,
    #[default]
    pub is_pinned: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct CommunityPostVote {
    pub id: String,
    pub post_id: String,
    pub user_id: String,
    pub vote: i8,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct CommunityComment {
    pub id: String,
    pub post_id: String,
    pub user_id: String,
    pub parent_id: Option<String>,
    pub body: String,
    #[default]
    pub score: i32,
    #[default]
    pub upvotes_count: i32,
    #[default]
    pub downvotes_count: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct CommunityCommentVote {
    pub id: String,
    pub comment_id: String,
    pub user_id: String,
    pub vote: i8,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct Tip {
    pub id: String,
    pub user_id: String,
    pub order_id: String,
    #[default]
    pub donor_name: String,
    pub donor_email: Option<String>,
    pub amount: i32,
    pub message: Option<String>,
    #[default]
    pub payment_type: String,
    #[default]
    pub status: String,
    pub snap_token: Option<String>,
    pub snap_redirect_url: Option<String>,
    pub media_type: Option<String>,
    pub media_url: Option<String>,
    pub media_start_seconds: Option<i32>,
    pub media_duration_seconds: Option<i32>,
    #[default]
    pub is_priority: bool,
    pub qr_string: Option<String>,
    pub qr_url: Option<String>,
    #[default]
    pub shown_on_overlay: bool,
    pub shown_at: Option<Timestamp>,
    pub raw_response: Option<Value>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct Event {
    pub id: String,
    pub user_id: String,
    pub public_code: String,
    pub title: String,
    pub slug: String,
    pub tagline: String,
    pub description: Option<String>,
    #[default]
    pub category: String,
    #[default]
    pub event_type: String,
    pub starts_at: Timestamp,
    pub ends_at: Option<Timestamp>,
    #[default]
    pub timezone: String,
    pub location: Option<String>,
    pub meeting_url: Option<String>,
    pub banner_url: Option<String>,
    pub organizer_name: Option<String>,
    pub organizer_contact: Option<String>,
    pub capacity: Option<i32>,
    #[default]
    pub is_free: bool,
    #[default]
    pub ticket_price: Decimal,
    #[default]
    pub status: String,
    #[default]
    pub registrations_count: i32,
    #[default]
    pub reserved_count: i32,
    #[default]
    pub views_count: i32,
    #[default]
    pub age_restriction: String,
    pub min_age: Option<i32>,
    pub max_age: Option<i32>,
    #[default]
    pub require_id_verification: bool,
    #[default]
    pub seating_mode: String,
    pub venue_name: Option<String>,
    pub city: Option<String>,
    pub maps_url: Option<String>,
    pub sales_starts_at: Option<Timestamp>,
    pub sales_ends_at: Option<Timestamp>,
    #[default]
    pub max_tickets_per_order: i32,
    #[default]
    pub is_refundable: bool,
    #[default]
    pub visibility: String,
    pub dress_code: Option<String>,
    pub terms_conditions: Option<String>,
    pub tags: Option<String>,
    #[default]
    pub bib_enabled: bool,
    pub bib_prefix: Option<String>,
    #[default]
    pub bib_start: i32,
    #[default]
    pub bib_digits: i32,
    pub jersey_sizes: Option<String>,
    pub jersey_size_quantities: Option<String>,
    #[default]
    pub jersey_size_selection_enabled: bool,
    pub jersey_image_url: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventMember {
    pub id: String,
    pub event_id: String,
    pub user_id: String,
    pub role: String,
    pub invited_by: Option<String>,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventInvitation {
    pub id: String,
    pub event_id: String,
    pub email: String,
    pub role: String,
    pub token_hash: String,
    pub status: String,
    pub expires_at: Timestamp,
    pub invited_by: Option<String>,
    pub accepted_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventZone {
    pub id: String,
    pub event_id: String,
    pub name: String,
    #[default]
    pub seating_type: String,
    pub price: Decimal,
    pub capacity: Option<i32>,
    #[default]
    pub registered_count: i32,
    #[default]
    pub reserved_count: i32,
    pub seat_prefix: Option<String>,
    pub seat_start: Option<i32>,
    pub bib_prefix: Option<String>,
    pub description: Option<String>,
    #[default]
    pub badge_color: String,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventRegistration {
    pub id: String,
    pub event_id: String,
    pub user_id: Option<String>,
    pub event_zone_id: Option<String>,
    pub promo_code_id: Option<String>,
    pub zone_name: Option<String>,
    #[default]
    pub quantity: i32,
    #[default]
    pub unit_price: Decimal,
    #[default]
    pub total_amount: Decimal,
    #[default]
    pub service_fee: Decimal,
    #[default]
    pub payable_amount: Decimal,
    pub seat_numbers: Option<String>,
    pub bib_numbers: Option<String>,
    pub name: String,
    pub email: String,
    pub phone: Option<String>,
    pub ktp_number: Option<String>,
    pub gender: Option<String>,
    pub attendee_age: Option<i32>,
    pub jersey_size: Option<String>,
    pub attendees_json: Option<String>,
    pub notes: Option<String>,
    pub ticket_code: String,
    pub ticket_codes: Option<String>,
    pub checked_in_tickets: Option<String>,
    #[default]
    pub status: String,
    pub checked_in_at: Option<Timestamp>,
    pub order_id: Option<String>,
    #[default]
    pub payment_status: String,
    pub payment_type: Option<String>,
    pub snap_token: Option<String>,
    pub snap_redirect_url: Option<String>,
    pub qr_string: Option<String>,
    pub qr_url: Option<String>,
    pub paid_at: Option<Timestamp>,
    pub payment_raw_response: Option<Value>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventPromoCode {
    pub id: String,
    pub event_id: String,
    pub campaign_name: String,
    pub code: String,
    pub discount_type: String,
    pub discount_value: Decimal,
    pub attendee_name: Option<String>,
    pub attendee_phone: Option<String>,
    pub used_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventBookmark {
    pub id: String,
    pub user_id: String,
    pub event_id: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventRegistrationNik {
    pub id: String,
    pub event_id: String,
    pub registration_id: String,
    pub nik: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventJerseyAllocation {
    pub id: String,
    pub event_id: String,
    pub size: String,
    #[default]
    pub allocated_count: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct UserKyc {
    pub id: String,
    pub user_id: String,
    pub full_name: String,
    #[serde(skip)]
    pub nik: String,
    pub ktp_path: String,
    #[serde(skip)]
    pub npwp_number: String,
    pub npwp_path: String,
    pub phone: Option<String>,
    pub address: Option<String>,
    #[default]
    pub status: String,
    pub rejection_reason: Option<String>,
    pub reviewed_by: Option<String>,
    pub face_path: Option<String>,
    pub submitted_at: Option<Timestamp>,
    pub reviewed_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct EventWithdrawal {
    pub id: String,
    pub user_id: String,
    pub event_id: String,
    pub amount: i64,
    pub bank_provider: String,
    pub bank_account_identifier: String,
    pub bank_account_name: String,
    #[default]
    pub status: String,
    pub admin_note: Option<String>,
    pub processed_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model(table = "personal_access_tokens")]
pub struct PersonalAccessToken {
    pub id: String,
    pub tokenable_type: String,
    pub tokenable_id: String,
    pub name: String,
    #[serde(skip)]
    pub token: String,
    pub abilities: Option<String>,
    pub last_used_at: Option<Timestamp>,
    pub expires_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

pub struct LinkPolicy;

#[policy]
impl LinkPolicy {
    pub fn manage(user: &User, link: &Link) -> Access {
        if user.id == link.user_id {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}

pub struct ProductPolicy;

#[policy]
impl ProductPolicy {
    pub fn manage(user: &User, product: &Product) -> Access {
        if user.id == product.user_id {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}

pub struct TransactionPolicy;

#[policy]
impl TransactionPolicy {
    pub fn view(user: &User, transaction: &Transaction) -> Access {
        if user.id == transaction.user_id {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}

pub struct UserKycPolicy;

#[policy]
impl UserKycPolicy {
    pub fn review(user: &User) -> bool {
        user.is_superadmin()
    }

    pub fn view_document(user: &User, kyc: &UserKyc) -> Access {
        if user.id == kyc.user_id || user.is_superadmin() {
            Access::allow()
        } else {
            Access::deny("Anda tidak memiliki akses ke dokumen ini.")
        }
    }
}

pub struct EventPolicy;

#[policy]
impl EventPolicy {
    pub fn manage(user: &User, event: &Event) -> Access {
        if user.id == event.user_id {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}

pub struct EventWithdrawalPolicy;

#[policy]
impl EventWithdrawalPolicy {
    pub fn manage(user: &User, withdrawal: &EventWithdrawal) -> Access {
        if user.id == withdrawal.user_id || user.is_superadmin() {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }

    pub fn review(user: &User) -> bool {
        user.is_superadmin()
    }
}

pub struct CommunityPostPolicy;

#[policy]
impl CommunityPostPolicy {
    pub fn delete(user: &User, post: &CommunityPost) -> Access {
        if user.id == post.user_id || user.is_superadmin() {
            Access::allow()
        } else {
            Access::deny("Anda tidak berhak menghapus postingan ini.")
        }
    }
}

pub struct CommunityCommentPolicy;

#[policy]
impl CommunityCommentPolicy {
    pub fn delete(user: &User, comment: &CommunityComment) -> Access {
        if user.id == comment.user_id || user.is_superadmin() {
            Access::allow()
        } else {
            Access::deny("Anda tidak berhak menghapus komentar ini.")
        }
    }
}
