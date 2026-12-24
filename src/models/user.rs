use laravel::auth::{Authenticatable, MustVerifyEmail, RememberToken};
use laravel::hash::PasswordHash;
use laravel::mail::Address;
use laravel::model::{Draft, Faker, Hooks, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model(hooks)]
#[derive(Authenticatable, MustVerifyEmail)]
pub struct User {
    pub id: String,
    pub name: String,
    pub email: String,
    #[column("Creator")]
    pub creator: Option<String>,
    pub email_verified_at: Option<Timestamp>,
    pub email_verification_code_hash: Option<String>,
    pub email_verification_code_expires_at: Option<Timestamp>,
    #[default]
    pub email_verification_code_attempts: i32,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub google_id: Option<String>,
    pub avatar: Option<String>,
    pub whatsapp: Option<String>,
    #[default]
    pub role: String,
    pub referral_code: Option<String>,
    pub referred_by: Option<String>,
    #[default]
    pub theme: String,
    pub custom_bg_color: Option<String>,
    pub custom_btn_color: Option<String>,
    pub custom_btn_text_color: Option<String>,
    #[default]
    pub button_shape: String,
    pub account_deletion_at: Option<Timestamp>,
    pub instagram: Option<String>,
    pub tiktok: Option<String>,
    pub website: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl User {
    pub fn creator_slug(&self) -> String {
        self.name
            .to_ascii_lowercase()
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .collect()
    }

    pub fn is_superadmin(&self) -> bool {
        self.role == "superadmin"
    }
}

impl Hooks for User {
    async fn creating(user: &mut Draft<Self>) -> laravel::Result<()> {
        if user.get(User::id).is_none_or(|id| id.is_empty()) {
            let id = crate::support::ids::next_id("users").await?;
            user.set(User::id, id);
        }
        Ok(())
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            id: "",
            name: fake.name(),
            email: fake.unique().email(),
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }
}

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
