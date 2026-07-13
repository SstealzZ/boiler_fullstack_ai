use crate::error::AppError;

/// Argon2id memory cost in kibibytes (19 MiB, OWASP recommended minimum).
const ARGON2_M_COST: u32 = 19_456;
/// Argon2id time cost (iterations).
const ARGON2_T_COST: u32 = 2;
/// Argon2id parallelism (lanes).
const ARGON2_P_COST: u32 = 1;

/// Hash a plaintext password with Argon2id, returning the PHC string for storage.
///
/// Uses explicit memory-hard parameters; verification reads the parameters back
/// from the stored PHC string, so the verifier instance can stay default.
///
/// # Errors
/// Returns [`AppError::Internal`] if parameter construction or hashing fails,
/// which indicates misconfiguration or resource exhaustion rather than user error.
pub fn hash_password(plain: &str) -> Result<String, AppError> {
    use argon2::password_hash::rand_core::OsRng;
    use argon2::password_hash::{PasswordHasher, SaltString};
    use argon2::{Algorithm, Argon2, Params, Version};

    let params = Params::new(ARGON2_M_COST, ARGON2_T_COST, ARGON2_P_COST, None)
        .map_err(|error| anyhow::Error::msg(format!("invalid argon2 parameters: {error}")))?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let salt = SaltString::generate(&mut OsRng);
    let phc = argon2
        .hash_password(plain.as_bytes(), &salt)
        .map_err(|error| anyhow::Error::msg(error.to_string()))?
        .to_string();
    Ok(phc)
}

/// Verify a plaintext password against a stored PHC string.
///
/// Returns `Ok(false)` for any mismatch or unparseable hash so the caller can raise
/// a single generic unauthorized error without leaking which check failed.
///
/// # Errors
/// Never returns an error for ordinary verification outcomes; only an unreachable
/// internal failure could surface, mapped to [`AppError::Internal`].
pub fn verify_password(plain: &str, phc: &str) -> Result<bool, AppError> {
    use argon2::password_hash::{PasswordHash, PasswordVerifier};
    use argon2::Argon2;

    let parsed = match PasswordHash::new(phc) {
        Ok(value) => value,
        Err(_) => return Ok(false),
    };
    Ok(Argon2::default()
        .verify_password(plain.as_bytes(), &parsed)
        .is_ok())
}
