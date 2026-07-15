# Project Conventions (boiler_fullstack)

> Authoritative project rules. This file extends the generic ECC rules
> ([common/coding-style.md](./coding-style.md), [rust/coding-style.md](../rust/coding-style.md),
> [typescript/coding-style.md](../typescript/coding-style.md)) and, where it
> explicitly says so, **overrides** them. **When this file conflicts with a
> generic ECC rule, this file wins.**
>
> Applies to the whole monorepo: `front/` (React + TypeScript + Vite),
> `back/` (Rust + axum + tokio), and `back_ai/` (Python FastAPI AI service).
> Stack-specific mechanics are mapped at the end of each rule. Python docstrings
> are Google-style (`"""One-line summary.` then `Args:` / `Returns:` / `Raises:`);
> its toolchain is ruff (lint + format) + mypy (strict) + pytest (80% gate), and
> logging goes through loguru — no raw `print()`.

## 1. Monolithic but modular

Ship a **single monolith per surface** — one frontend app, one backend service.
No premature microservices, no distributed-systems tax. Inside the monolith the
code is **strictly modular**:

- Organize by **domain/feature**, never by file type (mirrors the existing
  `back/src/routes/` and `front/src/components/ui/`).
- Each module has one clear responsibility and a small, stable public surface;
  internals stay private (`pub(crate)` in Rust; barrel/index re-exports in TS).
- Dependencies point one way, toward stable cores. No cycles.
- Prefer composition and narrow interfaces over god-objects.

> "Monolith with clean seams": cheap to run, easy to reason about, and still
> splittable later if a real boundary emerges. Do not split on speculation.

## 2. Professional code

Production-grade by default, not "works on my machine":

- Explicit error handling at every boundary; no silent failures, no swallowed
  errors (see [common/coding-style.md](./coding-style.md) → Error Handling).
- Named constants over magic numbers/strings.
- Consistent naming, formatting, and structure, enforced by the toolchain:
  `cargo fmt` + `cargo clippy -- -D warnings` (backend); `oxlint` + `tsc`
  (frontend).
- Types and contracts carry the load; the code reads like a spec.
- No dead code, no lingering `TODO`/`FIXME`, no debug leftovers.
- New behavior is testable and tested (80% target, [testing.md](./testing.md)).

## 3. Files capped at 400 lines (hard limit)

> **Overrides** [common/coding-style.md](./coding-style.md) → File Organization
> ("200–400 typical, 800 max"). Here the cap is **400 lines per file**, hard.

- Start splitting when a file approaches ~300 lines.
- Any file over 400 lines must be decomposed into focused modules.
- This cap is the primary forcing function for the modular structure in §1:
  the limit creates the seams.

## 4. One function = one responsibility

Every function does **exactly one thing** and is named after it.

- If you describe a function with "and" or "then", it does too much — split it.
- Keep functions short (guideline: under ~40 lines). Prefer early returns over
  nesting (max 2–3 levels deep).
- Side effects live at the edges (handlers, I/O, entrypoints); core logic stays
- pure and composable.

## 5. No inline comments

Do not scatter explanatory `//` / `#` / `// TODO` comments through the code.

- The code must explain itself: clear names, small functions, precise types.
- If a line needs a comment to be understood, rewrite the line.
- **Allowed**: module/function/type documentation via docstrings (§6), and a
  rare, high-signal note explaining a genuinely non-obvious **why** (an external
  constraint, a subtle invariant, a bug it prevents). Never narrate **what**
  the code does — that belongs in the code or a docstring.

## 6. Self-documenting code + English Google-style docstrings

Names and types carry the meaning; docstrings document the **intent** and the
**contract**. Public modules, functions, types, and components get a docstring
in **English**, **Google style**.

What "Google style" means here: a one-line summary (imperative mood: "Return …",
"Compute …"), an optional short description, then a structured block documenting
arguments, return value, and raised errors. English only.

Per-stack format:

**TypeScript** — JSDoc `/** */` with `@param`, `@returns`, `@throws`:

```ts
/**
 * Format a user's display name, falling back to email when the name is unset.
 *
 * @param user - The user to format.
 * @returns The display name, or the email when the name is missing.
 */
export function formatDisplayName(user: User): string {
  return user.name ?? user.email
}
```

**Rust** — `///` rustdoc with `# Arguments`, `# Returns`, `# Errors` sections:

```rust
/// Compute the discounted price for an order.
///
/// # Arguments
/// * `order` - The order to discount.
/// * `rate` - Discount rate, clamped to `[0.0, 1.0]`.
///
/// # Returns
/// The price after discount.
///
/// # Errors
/// Returns `ConfigError` if `rate` is outside `[0.0, 1.0]`.
fn apply_discount(order: &Order, rate: f64) -> Result<Money, ConfigError> { /* ... */ }
```

> Trivial private helpers and obvious one-liners do not need a docstring. When
> in doubt, document the public surface and anything non-obvious.

## 7. No emoji

No emoji anywhere in source: not in identifiers, code/logic strings, log
messages, comments, or docstrings. Commit messages and PR titles too.

> Emoji intentionally rendered as **user-facing product content** is a product
> decision, not a default for developers to sprinkle in. Default: none.

## 8. Logging — loguru-like

Structured, ergonomic, ready-out-of-the-box logging — the spirit of Python's
`loguru` (single import, sane defaults, leveled, structured) — mapped per stack:

| Stack | Tool | Notes |
|-------|------|-------|
| Rust (`back/`) | `tracing` + `tracing-subscriber` | structured spans/events; init once in `run()`; gate raw prints with `#![deny(clippy::print_stdout, clippy::dbg_macro)]` |
| TypeScript (`front/`) | one structured logger module (`src/lib/logger.ts`) | leveled `debug/info/warn/error`, structured payloads; `pino` if a library is preferred |

Rules:

- Never use raw `console.*` / `println!` / `print!` / `dbg!` / `eprintln!` in
  production code — route through the logger. This satisfies the existing
  "no `console.log`" rule in [typescript/coding-style.md](../typescript/coding-style.md).
- Log **structured fields**, not interpolated prose:
  `logger.info({ id }, 'order created')`, not `console.log('order id=42')`.
- Right level, right place: `debug`/`info` for flow, `warn` for recoverable
  issues, `error` for failures (always with context and the error).

## 9. Icons — lucide-react

All frontend icons come from **[`lucide-react`](https://lucide.dev/)**.

- Import named icons directly (tree-shakeable):
  `import { ChartColumn, Check } from 'lucide-react'`.
- For charts / data-viz, prefer lucide's chart glyphs (`ChartColumn`,
  `ChartLine`, `ChartPie`, `ChartArea`, `ChartNoAxesColumn`, …) over ad-hoc SVG.
- Do not hand-roll icon SVGs and do not add a second icon library.
- `lucide-react` is **not yet installed** — run `bun add lucide-react` in
  `front/` before first use (see CLAUDE.md action items).

## Enforcement (machine-checkable) — candidate, not yet wired

| Rule | Candidate mechanism | Note |
|------|---------------------|------|
| Files ≤ 400 lines | frontend: oxlint `max-lines` (verify availability) or a PreToolUse line-count hook; backend: review + hook | to wire on request |
| No raw prints | frontend: oxlint `no-console`; backend: `#![deny(clippy::print_stdout, clippy::dbg_macro)]` | to wire on request |
| No emoji | PreToolUse hook blocking non-ASCII on code lines | to wire on request |
| rustfmt / clippy / tsc / oxlint | already required by toolchain | active |
| One-function-one-responsibility, no inline comments, docstrings, modular-monolith | review-enforced judgment calls | doc-only |

> The "to wire on request" items add hooks/rules that run on every edit. Ask
> before enabling them.
