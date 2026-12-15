use laravel::http::{Middleware, Next, Redirect, Request, Response};
use laravel::prelude::*;
use sha2::{Digest, Sha256};

const SIGNATURE_PARAM: &str = "signature";
pub struct AuthUrlSignature;

impl Middleware for AuthUrlSignature {
    async fn handle(&self, request: Request, next: Next) -> laravel::Result<Response> {
        if request.method().as_str() != "GET" {
            return Ok(next.run(request).await);
        }

        let path_and_query = request
            .uri()
            .path_and_query()
            .map_or("/", |path_and_query| path_and_query.as_str());
        let (path, query) = path_and_query
            .split_once('?')
            .map_or((path_and_query, None), |(path, query)| (path, Some(query)));
        let mut signature = None;
        let mut other_query = Vec::new();
        for part in query.unwrap_or_default().split('&').filter(|part| !part.is_empty()) {
            let (name, value) = part.split_once('=').unwrap_or((part, ""));
            if name == SIGNATURE_PARAM {
                if value.is_empty() || signature.replace(value).is_some() {
                    return Err(laravel::abort(403));
                }
                continue;
            }
            other_query.push(part);
        }
        let unsigned_path = if other_query.is_empty() {
            path.to_owned()
        } else {
            format!("{path}?{}", other_query.join("&"))
        };
        let config = laravel::config();
        let key = config.app.key.as_deref().ok_or_else(|| laravel::abort(500))?;
        let signature_payload = format!("{}\n{}", request.origin(), unsigned_path);
        let expected = sign(key.as_bytes(), signature_payload.as_bytes());

        if let Some(signature) = signature {
            laravel::abort_unless(constant_time_eq(signature.as_bytes(), expected.as_bytes()), 403)?;
            return Ok(next.run(request).await);
        }

        let separator = if unsigned_path.contains('?') { '&' } else { '?' };
        let signed_url = format!(
            "{}{unsigned_path}{separator}{SIGNATURE_PARAM}={expected}",
            request.origin()
        );

        Ok(Redirect::to(signed_url).into_response())
    }
}

fn sign(key: &[u8], message: &[u8]) -> String {
    const BLOCK_SIZE: usize = 64;
    let mut block = [0; BLOCK_SIZE];
    if key.len() > BLOCK_SIZE {
        block[..32].copy_from_slice(&Sha256::digest(key));
    } else {
        block[..key.len()].copy_from_slice(key);
    }

    let mut inner = Vec::with_capacity(BLOCK_SIZE + message.len());
    inner.extend(block.iter().map(|byte| byte ^ 0x36));
    inner.extend_from_slice(message);
    let inner_hash = Sha256::digest(inner);

    let mut outer = Vec::with_capacity(BLOCK_SIZE + inner_hash.len());
    outer.extend(block.iter().map(|byte| byte ^ 0x5c));
    outer.extend_from_slice(&inner_hash);
    hex::encode(Sha256::digest(outer))
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    let mut difference = left.len() ^ right.len();
    for index in 0..left.len().max(right.len()) {
        difference |=
            usize::from(left.get(index).copied().unwrap_or_default() ^ right.get(index).copied().unwrap_or_default());
    }
    difference == 0
}
