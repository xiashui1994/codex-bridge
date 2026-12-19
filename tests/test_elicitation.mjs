import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const base = realpathSync(mkdtempSync(join(process.platform === 'darwin' ? '/tmp' : tmpdir(), 'relay-elicitation-')));
process.env.CODEX_BRIDGE_SOCKET_DIR = join(base, 'socket');
mkdirSync(process.env.CODEX_BRIDGE_SOCKET_DIR, { mode: 0o700 });
writeFileSync(join(process.env.CODEX_BRIDGE_SOCKET_DIR, 'context.key'), 'k'.repeat(32), { mode: 0o600 });
process.on('exit', () => rmSync(base, { recursive: true, force: true }));

const { sign } = await import('../src/context.mjs');
const { Store } = await import('../src/store.mjs');
const { Supervisor } = await import('../src/supervisor.mjs');

const origin = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

class MockRpcSupervisor extends Supervisor {
  async execute() {}
}

async function makeFixture(t, index) {
  const dir = join(base, 'case-' + index);
  const workspace = join(dir, 'ws');
  mkdirSync(workspace, { recursive: true });
  const store = new Store(dir);
  const supervisor = new MockRpcSupervisor(store);
  t.after(() => {
    run.idleTimer?.clear();
    run.totalTimer?.clear();
    store.close();
  });
  const ctx = { origin, roots: [workspace], hostProof: sign(origin, [workspace]) };
  const task = await supervisor.dispatch({ ...ctx, title: 'Elicitation', goal: 'G', requestKey: 'k1', cwd: workspace });
  const live = { ...store.tasks.get(task.id), status: 'running', threadId: 'thread-1', turnId: 'turn-1' };
  store.persist(live);

  const sent = [];
  let finishClosed;
  const closed = new Promise(resolve => { finishClosed = resolve; });
  const run = {
    rpc: {
      send: packet => sent.push(packet),
      request: () => Promise.resolve({}),
      close: () => Promise.resolve(),
    },
    ended: closed,
    closed,
    activeCommands: new Map(),
    commandIds: new Set(),
    finishClosed,
  };
  supervisor.runs.set(task.id, run);
  return { store, supervisor, ctx, taskId: task.id, run, sent };
}

test('mcpServer/elicitation/request holds RPC open and resumes with accept on approve=true', async t => {
  const { store, supervisor, ctx, taskId, run, sent } = await makeFixture(t, 1);
  const live = store.tasks.get(taskId);
  supervisor.message(live, run, {
    id: 42,
    method: 'mcpServer/elicitation/request',
    params: { message: 'Allow the playwright MCP server to run tool "browser_navigate"?' },
  });

  const blocked = store.tasks.get(taskId);
  assert.equal(blocked.status, 'blocked');
  assert.ok(blocked.noticeId);
  assert.equal(run.pendingRequest?.id, 42);
  assert.equal(sent.length, 0);

  const acked = await supervisor.inspect({ ...ctx, id: taskId, acknowledge: true, expectedNotice: blocked.noticeId });
  assert.equal(acked.status, 'blocked');

  const resumed = await supervisor.control({ ...ctx, id: taskId, action: 'resume', approve: true, expectedNotice: blocked.noticeId });
  assert.equal(resumed.status, 'running');
  assert.equal(run.pendingRequest, null);
  assert.deepEqual(sent, [{ id: 42, result: { action: 'accept', content: {} } }]);
});

test('mcpServer/elicitation/request responds cancel when approve=false or task cancelled', async t => {
  const f1 = await makeFixture(t, 2);
  f1.supervisor.message(f1.store.tasks.get(f1.taskId), f1.run, {
    id: 7,
    method: 'mcpServer/elicitation/request',
    params: { message: 'Allow tool?' },
  });
  const denied = await f1.supervisor.control({ ...f1.ctx, id: f1.taskId, action: 'resume', approve: false });
  assert.equal(denied.status, 'running');
  assert.deepEqual(f1.sent, [{ id: 7, result: { action: 'cancel', content: null } }]);

  const f2 = await makeFixture(t, 3);
  f2.supervisor.message(f2.store.tasks.get(f2.taskId), f2.run, {
    id: 9,
    method: 'mcpServer/elicitation/request',
    params: { message: 'Allow tool?' },
  });
  const cancelling = f2.supervisor.control({ ...f2.ctx, id: f2.taskId, action: 'cancel' });
  setImmediate(() => f2.run.finishClosed());
  const cancelled = await cancelling;
  assert.equal(cancelled.status, 'stopping');
  assert.deepEqual(f2.sent, [{ id: 9, result: { action: 'cancel', content: null } }]);
});
