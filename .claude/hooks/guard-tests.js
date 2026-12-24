// @ts-check
import { readFileSync } from 'node:fs';

const TEST_WRITER = 'spec-test-writer';
const TEST_PATH = /(\.spec\.tsx?|\.e2e-spec\.ts|\.test\.[cm]?[jt]sx?)\b|apps\/api\/test\//;
const BASH_WRITE =
  /(^|[^0-9&])>|\bsed\s+(-\w*\s+)*-i|\bperl\s+-\w*i|\btee\b|\b(rm|mv|cp|truncate|touch|ln)\s|\bgit\s+(checkout|restore|rm|mv)\b|\bpython3?\s+-c\b|\bnode\s+(-e|--eval|-p)\b|--(write|fix)\b/;

function bashTouchesTests(/** @type {string} */ command) {
  const cleaned = command.replace(/\d?>&\d|\d?>\s*\/dev\/null/g, '');
  return TEST_PATH.test(cleaned) && BASH_WRITE.test(cleaned);
}

function targets(/** @type {Record<string, unknown>} */ input) {
  const toolInput = /** @type {Record<string, unknown>} */ (input.tool_input ?? {});
  if (input.tool_name === 'Bash') {
    const command = typeof toolInput.command === 'string' ? toolInput.command : '';
    return bashTouchesTests(command) ? [command] : [];
  }
  const path = toolInput.file_path;
  return typeof path === 'string' && TEST_PATH.test(path) ? [path] : [];
}

const input = /** @type {Record<string, unknown>} */ (JSON.parse(readFileSync(0, 'utf8')));
const isTestWriter = typeof input.agent_id === 'string' && input.agent_type === TEST_WRITER;
const hits = targets(input);

if (hits.length > 0 && !isTestWriter) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          `Only the ${TEST_WRITER} subagent may write or change tests (CLAUDE.md, Testing workflow). ` +
          `Do not retry this change yourself. Delegate now with the Agent tool, subagent_type "${TEST_WRITER}", ` +
          'giving it the spec phase and the spec behaviour to cover, never your implementation. ' +
          'If you believe an existing test is wrong, stop and report it to the human instead.',
      },
    }),
  );
}
