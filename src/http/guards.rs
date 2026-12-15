use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::prelude::*;
use sha2::{Digest, Sha256};

use crate::models::{PersonalAccessToken, User};

#[singleton]
pub struct SanctumTokens;

impl RequestGuard for SanctumTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(token) = request.bearer_token() else {
            return Ok(None);
        };
        let Some((id, plain_text)) = token.split_once('|') else {
            return Ok(None);
        };
        let Ok(id) = id.parse::<i64>() else {
            return Ok(None);
        };
        let Some(token_record) = PersonalAccessToken::find(id).await? else {
            return Ok(None);
        };

        let digest = hex::encode(Sha256::digest(plain_text));
        if !constant_time_eq(token_record.token.as_bytes(), digest.as_bytes())
            || token_record.tokenable_type != "App\\Models\\User"
        {
            return Ok(None);
        }

        if token_record
            .expires_at
            .is_some_and(|expires_at| expires_at < laravel::now().into())
        {
            return Ok(None);
        }

        User::find(token_record.tokenable_id).await
    }
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&lhs, &rhs) in left.iter().zip(right.iter()) {
        diff |= lhs ^ rhs;
    }
    diff == 0
}
