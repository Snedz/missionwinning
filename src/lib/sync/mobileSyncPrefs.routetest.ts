import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST } from '../../../app/api/mobile/sync/prefs/route';
import { makeNextRequest } from '@/lib/api/testRequest';
import { restoreEnv, setTestEnv, snapshotEnv } from '@/lib/testEnv';

const owner = '10000000-0000-4000-8000-000000000001';

test('a retry or a fresh device at the same revision cannot replace saved preferences', async (t) => {
  const env = snapshotEnv();
  t.after(() => restoreEnv(env));
  setTestEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  setTestEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-anon-key');
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  let row: { revision: number; weight_unit: string } | null = { revision: 1, weight_unit: 'lb' };
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.origin, 'https://example.supabase.co');
    if (url.pathname === '/auth/v1/user') return Response.json({ id: owner, aud: 'authenticated' });
    assert.equal(url.pathname, '/rest/v1/mobile_user_prefs');
    const headers = new Headers(init?.headers);
    const method = init?.method ?? 'GET';
    if (method === 'POST' || method === 'PATCH') {
      const incoming = JSON.parse(String(init?.body)) as { user_id: string; revision: number; weight_unit: string };
      assert.equal(incoming.user_id, owner);
      if (method === 'POST') {
        if (row && headers.get('prefer')?.includes('resolution=ignore-duplicates')) return Response.json([]);
      } else {
        assert.equal(url.searchParams.get('user_id'), `eq.${owner}`);
        if (!row || url.searchParams.get('revision') !== `lt.${incoming.revision}` ||
          row.revision >= incoming.revision) return Response.json([]);
      }
      row = incoming;
    } else {
      assert.equal(url.searchParams.get('user_id'), `eq.${owner}`);
    }
    return Response.json(row ? [{ revision: row.revision }] : []);
  });

  async function push(revision: number) {
    const response = await POST(makeNextRequest('https://example.com/api/mobile/sync/prefs', {
      method: 'POST',
      headers: { Authorization: 'Bearer aaa.bbb.ccc', 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefs: { weightUnit: 'kg', revision } }),
    }));
    assert.equal(response.status, 200);
    return response.json();
  }

  assert.deepEqual(await push(1), { ok: true, skipped: true, revision: 1 });
  assert.equal(row?.weight_unit, 'lb');
  assert.deepEqual(await push(2), { ok: true, revision: 2 });
  assert.equal(row?.weight_unit, 'kg');
  row = null;
  assert.deepEqual(await push(1), { ok: true, revision: 1 });
});
