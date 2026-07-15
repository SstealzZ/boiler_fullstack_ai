use std::env;
use std::net::{IpAddr, SocketAddr};

use anyhow::{anyhow, Context, Result};

const DEFAULT_HOST: &str = "127.0.0.1";
const DEFAULT_PORT: u16 = 3000;
const DEFAULT_DB_HOST: &str = "localhost";
const DEFAULT_DB_PORT: &str = "5432";
const DEFAULT_DB_NAME: &str = "postgres";
/// Default base URL of the internal FastAPI AI service.
const DEFAULT_BACK_AI_URL: &str = "http://127.0.0.1:8001";
/// Minimum HMAC secret length, in bytes, for signing JWT access tokens.
const MIN_JWT_SECRET_LEN: usize = 32;

/// Application configuration assembled from environment variables.
///
/// Required values (`database_url`, `jwt_secret`) are validated at load time; the
/// process fails fast with a structured error if they are missing.
#[derive(Debug, Clone)]
pub struct Config {
    pub host: String,
    pub port: u16,
    pub database_url: String,
    pub cors_origins: Vec<String>,
    pub jwt_secret: String,
    pub back_ai_url: String,
    pub back_ai_internal_token: String,
}

impl Config {
    /// Load configuration from the environment, applying `dotenvy` first so a
    /// local `.env` file is honored during development.
    ///
    /// # Errors
    /// Returns an error if `DATABASE_URL` or `JWT_SECRET` is missing or invalid,
    /// or if `HOST`/`PORT` cannot be parsed.
    pub fn from_env() -> Result<Self> {
        let _ = dotenvy::dotenv();

        let database_url = database_url_from_env()?;
        let host = env::var("HOST").unwrap_or_else(|_| DEFAULT_HOST.to_string());
        let port = env::var("PORT")
            .ok()
            .map(|value| value.parse::<u16>())
            .transpose()
            .context("PORT must be a valid u16")?
            .unwrap_or(DEFAULT_PORT);
        let cors_origins = parse_cors_origins(env::var("CORS_ORIGINS").ok());
        let jwt_secret =
            validate_jwt_secret(&env::var("JWT_SECRET").context("JWT_SECRET is required")?)?;
        let back_ai_url =
            env::var("BACK_AI_URL").unwrap_or_else(|_| DEFAULT_BACK_AI_URL.to_string());
        let back_ai_internal_token =
            env::var("BACK_AI_INTERNAL_TOKEN").context("BACK_AI_INTERNAL_TOKEN is required")?;

        Ok(Self {
            host,
            port,
            database_url,
            cors_origins,
            jwt_secret,
            back_ai_url,
            back_ai_internal_token,
        })
    }

    /// Build the bind address from the configured host and port.
    ///
    /// # Errors
    /// Returns an error if `host` is not a valid IP address.
    pub fn socket_addr(&self) -> Result<SocketAddr> {
        let ip: IpAddr = self
            .host
            .parse()
            .map_err(|error| anyhow!("invalid HOST '{}': {}", self.host, error))?;
        Ok(SocketAddr::from((ip, self.port)))
    }
}

/// Resolve the Postgres connection string.
///
/// Prefer the individual `POSTGRES_*` fields when a user and password are
/// provided; otherwise fall back to the canonical `DATABASE_URL`.
///
/// # Errors
/// Returns an error when neither source yields a usable connection string.
fn database_url_from_env() -> Result<String> {
    let user = env::var("POSTGRES_USER").ok();
    let password = env::var("POSTGRES_PASSWORD").ok();
    if let (Some(user), Some(password)) = (user, password) {
        let host = env::var("POSTGRES_HOST").unwrap_or_else(|_| DEFAULT_DB_HOST.to_string());
        let port = env::var("POSTGRES_PORT").unwrap_or_else(|_| DEFAULT_DB_PORT.to_string());
        let db = env::var("POSTGRES_DB").unwrap_or_else(|_| DEFAULT_DB_NAME.to_string());
        return Ok(format!("postgres://{user}:{password}@{host}:{port}/{db}"));
    }
    env::var("DATABASE_URL").context("set DATABASE_URL or the POSTGRES_* connection fields")
}

fn parse_cors_origins(raw: Option<String>) -> Vec<String> {
    raw.filter(|value| !value.trim().is_empty())
        .map(|value| {
            value
                .split(',')
                .map(str::trim)
                .filter(|origin| !origin.is_empty())
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

/// Validate the JWT signing secret, enforcing the minimum length.
///
/// # Errors
/// Returns an error when the secret is shorter than [`MIN_JWT_SECRET_LEN`].
fn validate_jwt_secret(secret: &str) -> Result<String> {
    if secret.len() < MIN_JWT_SECRET_LEN {
        return Err(anyhow!(
            "JWT_SECRET must be at least {} characters",
            MIN_JWT_SECRET_LEN
        ));
    }
    Ok(secret.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_comma_separated_origins() {
        let origins = parse_cors_origins(Some("https://a.test, https://b.test".to_string()));
        assert_eq!(origins, vec!["https://a.test", "https://b.test"]);
    }

    #[test]
    fn returns_empty_vec_for_blank_origins() {
        assert!(parse_cors_origins(None).is_empty());
        assert!(parse_cors_origins(Some(String::new())).is_empty());
        assert!(parse_cors_origins(Some("   ".to_string())).is_empty());
    }

    #[test]
    fn accepts_jwt_secret_meeting_minimum_length() {
        assert!(validate_jwt_secret("x".repeat(MIN_JWT_SECRET_LEN).as_str()).is_ok());
    }

    #[test]
    fn rejects_short_jwt_secret() {
        assert!(validate_jwt_secret("too-short").is_err());
    }
}
