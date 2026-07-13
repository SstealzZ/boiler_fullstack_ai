#!/usr/bin/env node
/** PostToolUse lint-on-save: run `oxlint` (no fix) on edited frontend files. Non-blocking. */
const fs = require('fs');
const { execFileSync } = require('child_process');

const FRONT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.css']);

function log(message) {
  process.stderr.write(`[lint-on-save] ${message}\n`);
}

function main() {
  const filePath = process.env.FILE_PATH ?? '';
  if (!filePath) return;
  const normalized = filePath.replace(/\\/g, '/');
  if (!normalized.includes('/front/')) return;
  const ext = normalized.slice(normalized.lastIndexOf('.')).toLowerCase();
  if (!FRONT_EXTENSIONS.has(ext)) return;
  if (!fs.existsSync(filePath)) {
    log(`skipping missing file: ${filePath}`);
    return;
  }
  try {
    execFileSync('bunx', ['oxlint', filePath], {
      cwd: process.env.CLAUDE_PROJECT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
    });
  } catch (error) {
    const stderr = typeof error.stderr === 'string' ? error.stderr : error.message;
    log(`oxlint found issues in ${filePath}:\n${stderr}`);
  }
}

main();
