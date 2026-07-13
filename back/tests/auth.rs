//! Pure (no-database) unit tests for the auth crypto helpers.

use back::auth::password;
use back::auth::token::{self, JwtKeys};

/// Secret reused across unit tests; never used outside the test binary.
const TEST_SECRET: &str = "test-secret-not-for-production-do-not-use-32+chars";

#[test]
fn password_hash_then_verify_round_trips() {
    let hash = password::hash_password("correct horse battery").unwrap();
    assert!(password::verify_password("correct horse battery", &hash).unwrap());
}

#[test]
fn password_verify_rejects_wrong_password() {
    let hash = password::hash_password("correct horse battery").unwrap();
    assert!(!password::verify_password("definitely-wrong", &hash).unwrap());
}

#[test]
fn password_verify_rejects_unparseable_hash() {
    assert!(!password::verify_password("anything", "not-a-phc-string").unwrap());
}

#[test]
fn jwt_sign_then_verify_round_trips() {
    let keys = JwtKeys::from_secret(TEST_SECRET.as_bytes());
    let id = uuid::Uuid::new_v4();
    let token = token::sign_access(id, &keys, chrono::Utc::now()).unwrap();
    let claims = token::verify_access(&token, &keys).unwrap();
    assert_eq!(claims.sub, id);
}

#[test]
fn jwt_verify_rejects_tampered_token() {
    let keys = JwtKeys::from_secret(TEST_SECRET.as_bytes());
    let id = uuid::Uuid::new_v4();
    let mut token = token::sign_access(id, &keys, chrono::Utc::now()).unwrap();
    let replacement = if token.ends_with('A') { 'B' } else { 'A' };
    token.pop();
    token.push(replacement);
    assert!(token::verify_access(&token, &keys).is_err());
}

#[test]
fn jwt_verify_rejects_expired_token() {
    let keys = JwtKeys::from_secret(TEST_SECRET.as_bytes());
    let id = uuid::Uuid::new_v4();
    let past = chrono::Utc::now() - chrono::Duration::hours(1);
    let token = token::sign_access(id, &keys, past).unwrap();
    assert!(token::verify_access(&token, &keys).is_err());
}

#[test]
fn refresh_token_generation_is_unique() {
    let now = chrono::Utc::now();
    let first = token::generate_refresh(now, uuid::Uuid::new_v4()).unwrap();
    let second = token::generate_refresh(now, uuid::Uuid::new_v4()).unwrap();
    assert_ne!(first.raw, second.raw);
    assert_ne!(first.hash, second.hash);
}

#[test]
fn refresh_token_hash_is_deterministic() {
    assert_eq!(token::hash_refresh("abc"), token::hash_refresh("abc"));
    assert_ne!(token::hash_refresh("abc"), token::hash_refresh("abd"));
}
