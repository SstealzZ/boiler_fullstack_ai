use anyhow::Context;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use chrono::{DateTime, Duration, Utc};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use rand_core::{OsRng, RngCore};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::error::AppError;

/// Access-token lifetime in seconds (15 minutes).
pub const ACCESS_TOKEN_TTL_SECS: i64 = 900;
/// Refresh-token lifetime in seconds (7 days).
pub(crate) const REFRESH_TOKEN_TTL_SECS: i64 = 7 * 24 * 60 * 60;
/// Number of random bytes in an opaque refresh token (256 bits of entropy).
const REFRESH_BYTES: usize = 32;
/// JWT issuer claim value.
const ISSUER: &str = "boiler_fullstack";
/// JWT signing algorithm.
const ALGORITHM: jsonwebtoken::Algorithm = jsonwebtoken::Algorithm::HS256;

/// JWT access-token claims.
#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    /// Subject (authenticated user id).
    pub sub: Uuid,
    /// Expiry time as unix seconds.
    pub exp: i64,
    /// Issued-at time as unix seconds.
    pub iat: i64,
}

/// HMAC signing and verification keys derived from the configured secret.
pub struct JwtKeys {
    encoding: EncodingKey,
    decoding: DecodingKey,
}

impl JwtKeys {
    /// Build the key pair from an HMAC secret byte slice.
    pub fn from_secret(secret: &[u8]) -> Self {
        Self {
            encoding: EncodingKey::from_secret(secret),
            decoding: DecodingKey::from_secret(secret),
        }
    }

    /// Borrow the encoding (signing) key.
    pub fn encoding(&self) -> &EncodingKey {
        &self.encoding
    }

    /// Borrow the decoding (verification) key.
    pub fn decoding(&self) -> &DecodingKey {
        &self.decoding
    }
}

/// A generated refresh token: the raw secret sent to the client and its stored hash.
pub struct RefreshToken {
    /// URL-safe base64 secret transmitted in the cookie.
    pub raw: String,
    /// SHA-256 hex hash persisted as the database lookup key.
    pub hash: String,
    /// Session family the token belongs to; inherited across rotations so a
    /// replayed token can revoke its whole lineage.
    pub family_id: Uuid,
    /// Absolute expiry timestamp.
    pub expires_at: DateTime<Utc>,
}

/// Sign an access JWT for `user_id`, valid for [`ACCESS_TOKEN_TTL_SECS`] from `now`.
///
/// # Errors
/// Returns [`AppError::Internal`] if JWT encoding fails.
pub fn sign_access(user_id: Uuid, keys: &JwtKeys, now: DateTime<Utc>) -> Result<String, AppError> {
    let iat = now.timestamp();
    let claims = Claims {
        sub: user_id,
        iat,
        exp: iat + ACCESS_TOKEN_TTL_SECS,
    };
    encode(&Header::new(ALGORITHM), &claims, keys.encoding())
        .map_err(|error| AppError::Internal(anyhow::Error::msg(error.to_string())))
}

/// Verify an access JWT and return its claims.
///
/// # Errors
/// Returns [`AppError::Unauthorized`] for any missing, malformed, tampered,
/// expired, or wrongly-issued token.
pub fn verify_access(token: &str, keys: &JwtKeys) -> Result<Claims, AppError> {
    let mut validation = Validation::new(ALGORITHM);
    validation.set_issuer(&[ISSUER]);
    decode::<Claims>(token, keys.decoding(), &validation)
        .map(|data| data.claims)
        .map_err(|_| AppError::Unauthorized)
}

/// Generate a fresh opaque refresh token with its database hash and expiry.
///
/// # Errors
/// Returns [`AppError::Internal`] only on operating-system RNG failure.
pub fn generate_refresh(now: DateTime<Utc>, family_id: Uuid) -> Result<RefreshToken, AppError> {
    let mut bytes = [0u8; REFRESH_BYTES];
    OsRng
        .try_fill_bytes(&mut bytes)
        .context("operating system RNG unavailable")?;
    let raw = URL_SAFE_NO_PAD.encode(bytes);
    Ok(RefreshToken {
        hash: hash_refresh(&raw),
        raw,
        family_id,
        expires_at: now + refresh_max_age(),
    })
}

/// Hash a raw refresh token to its storage form via deterministic SHA-256 hex.
pub fn hash_refresh(raw: &str) -> String {
    let digest = Sha256::digest(raw.as_bytes());
    format!("{digest:x}")
}

/// Refresh-token lifetime expressed as a chrono [`Duration`].
pub fn refresh_max_age() -> Duration {
    Duration::seconds(REFRESH_TOKEN_TTL_SECS)
}
