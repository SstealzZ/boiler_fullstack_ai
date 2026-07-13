#!/usr/bin/env node
/**
 * PreToolUse guard: block emoji (Extended_Pictographic) in tool payloads.
 *
 * Applies to Write (tool_input.content) and Edit (tool_input.new_string). Files
 * under .claude/ or .github/ are exempt. Reports each offending line and exits
 * 2 to block.
 */
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

function fail(lines) {
  const preview = lines.slice(0, 5).join('\n  ');
  const suffix = lines.length > 5 ? `\n  ...and ${lines.length - 5} more` : '';
  process.stderr.write(
    `[emoji-guard] BLOCKED: emoji (Extended_Pictographic) are not allowed.\nOffending lines:\n  ${preview}${suffix}\n`,
  );
  process.exit(2);
}

function isExempt(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  return normalized.includes('/.claude/') || normalized.includes('/.github/');
}

function extractContent(payload) {
  const toolName = payload?.tool_name ?? '';
  const input = payload?.tool_input ?? {};
  if (toolName === 'Write') return input.content ?? '';
  if (toolName === 'Edit') return input.new_string ?? '';
  return '';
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
      process.stderr.write(`[emoji-guard] ignoring unparseable payload: ${error.message}\n`);
      return;
    }
    const filePath = payload?.tool_input?.file_path ?? '';
    if (isExempt(filePath)) return;
    const content = extractContent(payload);
    if (!content) return;
    const offending = content.split('\n').filter((line) => EMOJI_PATTERN.test(line));
    if (offending.length > 0) fail(offending);
  });
}

main();
