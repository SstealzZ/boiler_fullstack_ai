#!/usr/bin/env node
/**
 * Stop hook: run the full verification matrix and report a summary.
 *
 * Steps run with per-step timeouts; failures are collected and reported but
 * never crash the runner. The Rust toolchain lives under ~/.cargo/bin (rustup),
 * so it is prepended to PATH for the backend steps.
 */
const fs = require('fs');
const { execSync } = require('child_process');

const ROOT = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const FRONT = `${ROOT}/front`;
const BACK = `${ROOT}/back`;
const STEP_TIMEOUT_MS = 180000;

const ENV = {
  ...process.env,
  PATH: `${process.env.HOME}/.cargo/bin:${process.env.PATH ?? ''}`,
};

const steps = [
  { name: 'front lint', run: () => run('bun run lint', FRONT) },
  { name: 'front typecheck', run: () => run('bun run typecheck', FRONT) },
  { name: 'front test', run: () => run('bun run test:run', FRONT) },
  { name: 'back fmt --check', run: () => run('cargo fmt --check', BACK) },
  { name: 'back clippy', run: () => run('cargo clippy -- -D warnings', BACK) },
  { name: 'back test', run: () => run('cargo test', BACK) },
  { name: 'back raw-print grep', run: grepRawPrints },
];

function run(command, cwd) {
  try {
    execSync(command, {
      cwd,
      env: ENV,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: STEP_TIMEOUT_MS,
      encoding: 'utf8',
    });
    return { ok: true };
  } catch (error) {
    const stderr = typeof error.stderr === 'string' ? error.stderr : '';
    const stdout = typeof error.stdout === 'string' ? error.stdout : '';
    return { ok: false, detail: truncate((stderr || stdout || error.message).trim(), 2000) };
  }
}

function grepRawPrints() {
  const srcDir = `${BACK}/src`;
  if (!fs.existsSync(srcDir)) return { ok: true };
  try {
    const out = execSync(
      `grep -rnE "(^|[^[:alnum:]_])(println|eprintln|print|eprint|dbg)!\\(" "${srcDir}"`,
      { stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000, encoding: 'utf8' },
    );
    return { ok: false, detail: `Raw print macros found (use tracing instead):\n${truncate(out.trim(), 2000)}` };
  } catch (error) {
    if (error.status === 1) return { ok: true };
    return { ok: false, detail: `grep error: ${error.message}` };
  }
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max)}\n...[truncated]` : text;
}

function main() {
  const results = steps.map((step) => ({ name: step.name, ...step.run() }));
  const lines = ['', '=== verify-stop summary ==='];
  for (const r of results) {
    lines.push(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}`);
    if (!r.ok && r.detail) lines.push(r.detail);
  }
  const failed = results.filter((r) => !r.ok);
  lines.push(
    failed.length === 0
      ? 'All verification steps passed.'
      : `${failed.length} step(s) failed. See details above.`,
  );
  lines.push('');
  process.stderr.write(lines.join('\n'));
}

main();
