use axum::extract::State;
use axum::routing::{get, post};
use axum::{Json, Router};
use axum_extra::extract::cookie::{Cookie, SameSite};
use axum_extra::extract::CookieJar;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgPool};

use crate::auth::extract::AuthUser;
use crate::auth::password;
use crate::auth::token::{self, RefreshToken, REFRESH_TOKEN_TTL_SECS};
use crate::error::{code, AppError};
use crate::response::ApiResponse;
use crate::state::AppState;

/// Refresh cookie name.
const REFRESH_COOKIE_NAME: &str = "refresh_token";
/// Refresh cookie path; scopes the cookie so it is sent only to auth endpoints.
const REFRESH_COOKIE_PATH: &str = "/api/auth";
/// Minimum password length accepted at registration and login.
const MIN_PASSWORD_LEN: usize = 8;
/// PostgreSQL SQLSTATE for a unique-violation error.
const PG_UNIQUE_VIOLATION: &str = "23505";

/// Rate-limited auth routes: the credential-submission brute-force surface.
pub fn auth_limited_router() -> Router<AppState> {
    Router::new()
        .route("/api/auth/register", post(register))
        .route("/api/auth/login", post(login))
}

/// Auth routes exempt from rate limiting: token rotation, teardown, and identity.
pub fn auth_unlimited_router() -> Router<AppState> {
    Router::new()
        .route("/api/auth/refresh", post(refresh))
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/me", get(me))
}

#[derive(Debug, Deserialize)]
struct RegisterRequest {
    email: String,
    password: String,
}

#[derive(Debug, Deserialize)]
struct LoginRequest {
    email: String,
    password: String,
}

/// Public user shape serialized in auth responses; never exposes the password hash.
#[derive(Debug, FromRow, Serialize)]
pub struct UserPublic {
    pub id: uuid::Uuid,
    pub email: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Serialize)]
struct AuthBody {
    user: UserPublic,
    access_token: String,
}

/// Persisted user columns needed to verify credentials at login.
#[derive(Debug, FromRow)]
struct UserCredentials {
    id: uuid::Uuid,
    email: String,
    password_hash: String,
    created_at: chrono::DateTime<chrono::Utc>,
}

/// Refresh-token row joined with the owning user, used during rotation.
#[derive(Debug, FromRow)]
struct StoredRefresh {
    user_id: uuid::Uuid,
    family_id: uuid::Uuid,
    expires_at: chrono::DateTime<chrono::Utc>,
    email: String,
    created_at: chrono::DateTime<chrono::Utc>,
}

/// `POST /api/auth/register` -> 200 + tokens, or 400 on invalid/duplicate input.
///
/// # Errors
/// Returns [`AppError::BadRequest`] for invalid credentials or a registered email.
async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterRequest>,
) -> Result<(CookieJar, Json<ApiResponse<AuthBody>>), AppError> {
    let (email, password) = validate_credentials(&body.email, &body.password)?;
    let password_hash = password::hash_password(&password)?;
    let user = create_user(state.pool(), &email, &password_hash).await?;
    issue_session(
        state.pool(),
        &state,
        user,
        uuid::Uuid::new_v4(),
        CookieJar::new(),
    )
    .await
}

/// `POST /api/auth/login` -> 200 + tokens, or 401 on bad credentials.
///
/// # Errors
/// Returns [`AppError::Unauthorized`] when the email is unknown or the password mismatches.
async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginRequest>,
) -> Result<(CookieJar, Json<ApiResponse<AuthBody>>), AppError> {
    let (email, password) = validate_credentials(&body.email, &body.password)?;
    let credentials = sqlx::query_as::<_, UserCredentials>(
        "SELECT id, email, password_hash, created_at FROM users WHERE email = $1",
    )
    .bind(&email)
    .fetch_optional(state.pool())
    .await?
    .ok_or(AppError::Unauthorized)?;
    if !password::verify_password(&password, &credentials.password_hash)? {
        return Err(AppError::Unauthorized);
    }
    let user = UserPublic {
        id: credentials.id,
        email: credentials.email,
        created_at: credentials.created_at,
    };
    issue_session(
        state.pool(),
        &state,
        user,
        uuid::Uuid::new_v4(),
        CookieJar::new(),
    )
    .await
}

/// `POST /api/auth/refresh` -> 200 + rotated tokens, or 401 without a valid refresh cookie.
///
/// Runs as a single transaction with `FOR UPDATE` so concurrent rotations of the
/// same token serialize. The conditional revoke (`revoked_at IS NULL`) is the
/// reuse detector: zero rows affected means the presented token was already
/// revoked, so it is being replayed and the entire token family is revoked
/// before returning 401. Strict one-time-use: a legitimate second tab racing
/// the first will see one request win and the other 401.
///
/// # Errors
/// Returns [`AppError::Unauthorized`] when the cookie is missing, unknown,
/// expired, or replayed (reuse detected).
async fn refresh(
    State(state): State<AppState>,
    jar: CookieJar,
) -> Result<(CookieJar, Json<ApiResponse<AuthBody>>), AppError> {
    let raw = jar
        .get(REFRESH_COOKIE_NAME)
        .map(|cookie| cookie.value().to_string());
    let Some(raw) = raw else {
        return Err(AppError::Unauthorized);
    };
    let hash = token::hash_refresh(&raw);
    let now = Utc::now();

    let mut tx = state.pool().begin().await?;

    let stored = sqlx::query_as::<_, StoredRefresh>(
        "SELECT rt.user_id, rt.family_id, rt.expires_at, \
         u.email, u.created_at FROM refresh_tokens rt \
         JOIN users u ON u.id = rt.user_id \
         WHERE rt.token_hash = $1 FOR UPDATE",
    )
    .bind(&hash)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::Unauthorized)?;

    if stored.expires_at <= now {
        return Err(AppError::Unauthorized);
    }

    let revoked = sqlx::query(
        "UPDATE refresh_tokens SET revoked_at = $1 \
         WHERE token_hash = $2 AND revoked_at IS NULL",
    )
    .bind(now)
    .bind(&hash)
    .execute(&mut *tx)
    .await?
    .rows_affected();

    if revoked == 0 {
        sqlx::query(
            "UPDATE refresh_tokens SET revoked_at = $1 \
             WHERE family_id = $2 AND revoked_at IS NULL",
        )
        .bind(now)
        .bind(stored.family_id)
        .execute(&mut *tx)
        .await?;
        tx.commit().await?;
        tracing::warn!(
            family_id = %stored.family_id,
            user_id = %stored.user_id,
            "refresh token reuse detected; family revoked"
        );
        return Err(AppError::Unauthorized);
    }

    let user = UserPublic {
        id: stored.user_id,
        email: stored.email,
        created_at: stored.created_at,
    };
    let result = issue_session(&mut *tx, &state, user, stored.family_id, jar).await?;
    tx.commit().await?;
    Ok(result)
}

/// `POST /api/auth/logout` -> 200; revokes the current refresh token and clears the cookie.
///
/// Idempotent: succeeds even with no cookie or an unknown token.
async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> Result<(CookieJar, Json<ApiResponse<()>>), AppError> {
    if let Some(raw) = jar
        .get(REFRESH_COOKIE_NAME)
        .map(|cookie| cookie.value().to_string())
    {
        let hash = token::hash_refresh(&raw);
        sqlx::query(
            "UPDATE refresh_tokens SET revoked_at = $1 \
             WHERE token_hash = $2 AND revoked_at IS NULL",
        )
        .bind(Utc::now())
        .bind(&hash)
        .execute(state.pool())
        .await?;
    }
    let jar = jar.remove(build_expired_refresh_cookie());
    Ok((jar, Json(ApiResponse::success(()))))
}

/// `GET /api/auth/me` -> 200 + the authenticated user.
///
/// # Errors
/// Returns [`AppError::Unauthorized`] (via the [`AuthUser`] extractor) without a valid
/// access token, or [`AppError::Database`] if the lookup fails.
async fn me(
    AuthUser { id }: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<ApiResponse<UserPublic>>, AppError> {
    let user =
        sqlx::query_as::<_, UserPublic>("SELECT id, email, created_at FROM users WHERE id = $1")
            .bind(id)
            .fetch_one(state.pool())
            .await?;
    Ok(Json(ApiResponse::success(user)))
}

/// Validate and normalize an `(email, password)` credential pair.
///
/// # Errors
/// Returns [`AppError::BadRequest`] when the email is malformed or the password too short.
fn validate_credentials(email: &str, password: &str) -> Result<(String, String), AppError> {
    let email = email.trim();
    if !is_valid_email(email) {
        return Err(AppError::BadRequest {
            message: code::INVALID_EMAIL.to_string(),
        });
    }
    if password.len() < MIN_PASSWORD_LEN {
        return Err(AppError::BadRequest {
            message: code::PASSWORD_TOO_SHORT.to_string(),
        });
    }
    Ok((email.to_lowercase(), password.to_string()))
}

/// Lightweight structural email check (non-empty local part, dotted domain).
fn is_valid_email(email: &str) -> bool {
    let Some(at) = email.find('@') else {
        return false;
    };
    let (local, domain) = email.split_at(at);
    let domain = &domain[1..];
    !local.is_empty() && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.')
}

/// Insert a new user, mapping a duplicate email to a client-safe bad-request error.
///
/// # Errors
/// Returns [`AppError::BadRequest`] on a unique violation; otherwise [`AppError::Database`].
async fn create_user(
    pool: &PgPool,
    email: &str,
    password_hash: &str,
) -> Result<UserPublic, AppError> {
    match sqlx::query_as::<_, UserPublic>(
        "INSERT INTO users (email, password_hash) VALUES ($1, $2) \
         RETURNING id, email, created_at",
    )
    .bind(email)
    .bind(password_hash)
    .fetch_one(pool)
    .await
    {
        Ok(user) => Ok(user),
        Err(error) if is_unique_violation(&error) => Err(AppError::BadRequest {
            message: code::EMAIL_TAKEN.to_string(),
        }),
        Err(error) => Err(error.into()),
    }
}

/// Store a refresh token's hash, family, and expiry bound to its user.
///
/// Accepts any SQLx executor so it can run inside the caller's transaction
/// (refresh rotation) or against the pool directly (register/login).
///
/// # Errors
/// Returns [`AppError::Database`] if the insert fails.
async fn persist_refresh_token<'c, E>(
    executor: E,
    token: &RefreshToken,
    user_id: uuid::Uuid,
) -> Result<(), AppError>
where
    E: sqlx::Executor<'c, Database = sqlx::Postgres>,
{
    sqlx::query(
        "INSERT INTO refresh_tokens (token_hash, user_id, family_id, expires_at) \
         VALUES ($1, $2, $3, $4)",
    )
    .bind(&token.hash)
    .bind(user_id)
    .bind(token.family_id)
    .bind(token.expires_at)
    .execute(executor)
    .await?;
    Ok(())
}

/// Issue a fresh refresh + access token pair, persist the refresh token, and set the cookie.
///
/// `family_id` ties the new refresh token to its session family: register/login
/// start a new family, while rotation inherits the existing one. Accepts any
/// SQLx executor so the rotation can persist inside its transaction.
///
/// # Errors
/// Returns [`AppError::Internal`] on token generation or signing failure.
async fn issue_session<'c, E>(
    executor: E,
    state: &AppState,
    user: UserPublic,
    family_id: uuid::Uuid,
    jar: CookieJar,
) -> Result<(CookieJar, Json<ApiResponse<AuthBody>>), AppError>
where
    E: sqlx::Executor<'c, Database = sqlx::Postgres>,
{
    let now = Utc::now();
    let refresh = token::generate_refresh(now, family_id)?;
    persist_refresh_token(executor, &refresh, user.id).await?;
    let access_token = token::sign_access(user.id, state.jwt_keys(), now)?;
    let jar = jar.add(build_refresh_cookie(&refresh.raw));
    Ok((
        jar,
        Json(ApiResponse::success(AuthBody { user, access_token })),
    ))
}

/// Build the long-lived refresh cookie set on login, registration, and rotation.
fn build_refresh_cookie(raw: &str) -> Cookie<'static> {
    Cookie::build((REFRESH_COOKIE_NAME, raw.to_string()))
        .http_only(true)
        .secure(!cfg!(debug_assertions))
        .same_site(SameSite::Lax)
        .path(REFRESH_COOKIE_PATH)
        .max_age(cookie::time::Duration::seconds(REFRESH_TOKEN_TTL_SECS))
        .build()
}

/// Build a same-name, same-path expired cookie used to clear the refresh cookie on logout.
fn build_expired_refresh_cookie() -> Cookie<'static> {
    Cookie::build((REFRESH_COOKIE_NAME, ""))
        .path(REFRESH_COOKIE_PATH)
        .max_age(cookie::time::Duration::ZERO)
        .build()
}

/// Return true when a sqlx error is a Postgres unique-violation.
fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .and_then(|db| db.code())
        .is_some_and(|code| code == PG_UNIQUE_VIOLATION)
}
