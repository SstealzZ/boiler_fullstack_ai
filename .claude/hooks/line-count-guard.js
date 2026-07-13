#!/usr/bin/env node
/**
 * PreToolUse guard: block Write payloads exceeding the project line cap.
 *
 * Reads the Claude Code hook payload from stdin and exits 2 (blocking) when the
 * incoming file content exceeds the configured maximum line count. Files under
 * .claude/ or .github/ are exempt so the hook does not gate its own config.
 */
const MAX_LINES = 400;

function fail(message) {
  process.stderr.write(`[line-count-guard] BLOCKED: ${message}\n`);
  process.exit(2);
}

function isExempt(filePath) {
  return filePath.includes('/.claude/') || filePath.includes('/.github/');
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    raw += chunk;
  });
  process.stdin.on('end', () => {
    if (!raw) return;
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch (error) {
      process.stderr.write(`[line-count-guard] ignoring unparseable payload: ${error.message}\n`);
      return;
    }
    const filePath = payload?.tool_input?.file_path ?? '';
    if (isExempt(filePath.replace(/\\/g, '/'))) return;
    const content = payload?.tool_input?.content ?? '';
    if (!content) return;
    const lineCount = content.split('\n').length;
    if (lineCount > MAX_LINES) {
      fail(
        `${filePath || '(unknown file)'} exceeds the ${MAX_LINES}-line hard cap (${lineCount} lines). Split into focused modules.`,
      );
    }
  });
}

main();
