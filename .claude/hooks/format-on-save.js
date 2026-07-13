#!/usr/bin/env node
/** PostToolUse format-on-save: run `oxlint --fix` on edited frontend files. Non-blocking. */
const fs = require('fs');
const { execFileSync } = require('child_process');

const FRONT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.css']);

function log(message) {
  process.stderr.write(`[format-on-save] ${message}\n`);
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
    execFileSync('bunx', ['oxlint', '--fix', filePath], {
      cwd: process.env.CLAUDE_PROJECT_DIR,
      stdio: ['ignore', 'ignore', 'pipe'],
      timeout: 30000,
    });
  } catch (error) {
    log(`oxlint --fix failed for ${filePath}: ${error.message}`);
  }
}

main();
