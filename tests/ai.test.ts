import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { askOpenAiCompatible, extractJson, listModels, toMessages } from '../src/lib/ai-openai';
import type { AiSettings } from '../src/lib/ai-providers';

test('extractJson finds the JSON in what a model writes around it', () => {
  assert.equal(extractJson('Here you go:\n```json\n[{"a":1}]\n```'), '[{"a":1}]');
  assert.equal(extractJson('<think>maybe {this}</think>{"a":[1,2]} Hope it helps!'), '{"a":[1,2]}');
});

test('toMessages keeps the order of a chat and puts the rules first', () => {
  const messages = toMessages({
    label: 'test',
    config: { systemInstruction: 'You are Ada.' },
    contents: [
      { role: 'user', parts: [{ text: 'Hi' }] },
      { role: 'model', parts: [{ text: 'Hello' }] },
      { role: 'user', parts: [{ text: 'How are you?' }] },
    ],
  });
  assert.deepEqual(messages.map((m) => [m.role, m.content]), [
    ['system', 'You are Ada.'],
    ['user', 'Hi'],
    ['assistant', 'Hello'],
    ['user', 'How are you?'],
  ]);
});

let server: http.Server;
let settings: AiSettings;
let busy = 0;

before(async () => {
  server = http.createServer((req, res) => {
    const reply = (status: number, body: unknown) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    if (req.headers.authorization !== 'Bearer good') return reply(401, { error: { message: 'Bad key' } });
    if (req.url === '/v1/models') return reply(200, { data: [{ id: 'chat-large' }, { id: 'text-embedding-3' }] });
    if (busy-- > 0) return reply(503, {});
    return reply(200, { choices: [{ message: { content: '```json\n{"ok":true}\n```' } }] });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  settings = { provider: 'custom', apiKey: 'good', model: 'chat-large', baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/` };
});
after(() => server.close());

const json = { label: 'test', contents: 'Answer', config: { responseMimeType: 'application/json' } };

test('listModels leaves out models that cannot chat', async () => {
  assert.deepEqual(await listModels(settings), ['chat-large']);
});

test('a busy service is asked once more', async () => {
  busy = 1;
  assert.deepEqual(JSON.parse((await askOpenAiCompatible(json, settings)).text), { ok: true });
});

test('a refused key is reported with its status', async () => {
  await assert.rejects(askOpenAiCompatible(json, { ...settings, apiKey: 'wrong' }), { status: 401, message: 'Bad key' });
});
