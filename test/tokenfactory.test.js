import test from 'node:test';
import assert from 'node:assert/strict';
import { TokenFactory, parseJson, EVIDENCE_SCHEMA } from '../src/tokenfactory.js';

function mockFetch(log, reply) {
  return async (url, init) => {
    log.push({ url, init });
    if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'meta-llama/x' }, { id: 'nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B' }] }));
    return new Response(JSON.stringify({ id: 'req-1', model: 'nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B', choices: [{ message: { content: reply } }], usage: { total_tokens: 10 } }));
  };
}

test('calls the Token Factory API directly with the Nemotron VL model, an image part and a JSON schema', async () => {
  const log = [];
  const tf = new TokenFactory({ apiKey: 'test-key', fetchImpl: mockFetch(log, '<think>reading</think>{"ok":true}') });
  const out = await tf.json({ system: 's', user: 'u', image: 'data:image/png;base64,AAAA', schemaName: 'acb54_evidence', schema: EVIDENCE_SCHEMA });
  assert.equal(log[0].url, 'https://api.tokenfactory.nebius.com/v1/models');
  assert.equal(log[1].url, 'https://api.tokenfactory.nebius.com/v1/chat/completions');
  assert.equal(log[1].init.headers.Authorization, 'Bearer test-key');
  const body = JSON.parse(log[1].init.body);
  assert.equal(body.model, 'nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B');
  assert.equal(body.response_format.type, 'json_schema');
  assert.equal(body.messages[1].content[1].type, 'image_url');
  assert.deepEqual(out.data, { ok: true });
  assert.equal(out.meta.provider, 'nebius-token-factory');
  assert.equal(out.meta.request_id, 'req-1');
});

test('an explicit model id skips discovery', async () => {
  const log = [];
  const tf = new TokenFactory({ apiKey: 'k', model: 'nvidia/Nemotron-3.5-Super-VL', fetchImpl: mockFetch(log, '{}') });
  await tf.json({ system: 's', user: 'u', schemaName: 'x', schema: {} });
  assert.equal(log.length, 1);
});

test('parseJson takes the outer object and rejects replies with none', () => {
  assert.deepEqual(parseJson('Sure: {"a":{"b":1}} done'), { a: { b: 1 } });
  assert.throws(() => parseJson('no json here'));
});
