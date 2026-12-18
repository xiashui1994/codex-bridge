import test from 'node:test';
import assert from 'node:assert/strict';
import { browserInstructions } from '../src/codex.mjs';
import { executionAppServerArgs } from '../src/execution.mjs';

test('executionAppServerArgs disables desktop-private browser plugins', () => {
  for (const plugin of [
    'plugins.codex-bridge-desktop@codex-bridge-local.enabled=false',
    'plugins.unified-computer-use@openai-bundled.enabled=false',
    'plugins.browser@openai-bundled.enabled=false',
    'plugins.computer-use@openai-bundled.enabled=false',
    'plugins.chrome@openai-bundled.enabled=false',
  ]) {
    assert.ok(executionAppServerArgs.includes(plugin), `missing ${plugin}`);
  }
});

test('browserInstructions routes browser tasks to playwright MCP and away from cua_repl', () => {
  assert.match(browserInstructions, /playwright MCP/i);
  assert.match(browserInstructions, /cua_repl/);
  assert.match(browserInstructions, /node_repl/);
});
