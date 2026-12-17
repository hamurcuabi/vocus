import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, mock, test } from 'node:test';
import gplay from 'google-play-scraper';
// @ts-expect-error -- package ships without type definitions
import appStore from 'app-store-scraper';

/**
 * Fetching and analyzing reviews from start to end, with made-up stores and a made-up AI.
 * Nothing here reaches the internet.
 */

// Must be set before anything that reads the data folder is loaded.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocus-test-'));
process.env.VOCUS_DATA_DIR = dir;
delete process.env.GEMINI_API_KEY;

const load = async () => ({
  settings: await import('../src/lib/app-settings'),
  storage: await import('../src/lib/storage'),
  pipeline: await import('../src/lib/review-pipeline'),
  refresh: await import('../src/lib/refresh-job'),
});

// --- The stores -------------------------------------------------------------------------------

interface StoreReview {
  id: string;
  score: number;
  text: string;
  date: string;
  replyText?: string;
}
const stores = { android: [] as StoreReview[], ios: [] as StoreReview[], androidDown: false, iosDown: false };

mock.method(gplay, 'reviews', async () => {
  if (stores.androidDown) throw new Error('Google Play is down');
  return { data: stores.android.map((r) => ({ ...r, userName: 'Ada', version: '2.1' })) };
});
mock.method(appStore, 'reviews', async ({ page }: { page: number }) => {
  if (stores.iosDown) throw new Error('App Store is down');
  return page === 1 ? stores.ios.map(({ date, ...r }) => ({ ...r, updated: date, userName: 'Bob', version: '2.1' })) : [];
});
// The store page gives the AI some background; here it cannot be read, which is allowed.
mock.method(gplay, 'app', async () => {
  throw new Error('offline');
});
mock.method(appStore, 'app', async () => {
  throw new Error('offline');
});

// --- The AI -----------------------------------------------------------------------------------

/** What the AI answers next: a status and the text of its message. */
let answer: (reviewIds: string[]) => { status: number; content?: string } = () => ({ status: 500 });
const prompts: string[] = [];
let server: http.Server;

before(async () => {
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const prompt: string = JSON.parse(body).messages.at(-1).content;
      prompts.push(prompt);
      const ids = [...prompt.matchAll(/(?:android|ios)_[\w-]+/g)].map((m) => m[0]);
      const { status, content } = answer([...new Set(ids)]);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(status === 200 ? { choices: [{ message: { content } }] } : { error: { message: 'busy' } }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});
after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const connectAi = async () => {
  const { settings } = await load();
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`;
  settings.updateAppSettings({ lang: 'en', ai: { provider: 'custom', apiKey: 'test', model: 'test-model', baseUrl } });
};
const disconnectAi = async () => (await load()).settings.updateAppSettings({ lang: 'en', ai: undefined });

/** An AI that reads every review it is given as a bug in checkout. */
const analysis = (review_id: string) => ({
  review_id,
  primary_category: 'BUG_CRASH',
  secondary_tags: ['checkout'],
  sentiment: 'NEGATIVE',
  urgency_score: 5,
  summary: 'Checkout crashes',
  pm_insight: { key_takeaway: 'Checkout is broken for some users', feature_opportunity: null },
  dev_insight: { issue_type: 'Crash', suspected_component: 'Checkout', reproduction_hint: 'Pay with a card', recommended_action: 'Fix it' },
});
const answersAll = (ids: string[]) => ({ status: 200, content: JSON.stringify(ids.map(analysis)) });

// --- One app, made fresh for every test ---------------------------------------------------------

const APP = 'shop';
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

beforeEach(async () => {
  const { storage } = await load();
  if (storage.getProjectById(APP)) storage.deleteProject(APP);
  storage.createProject({
    id: APP,
    name: 'Shop',
    description: '',
    iosAppId: '123',
    androidPackageName: 'com.shop',
    country: 'us',
    language: 'en',
    ingestion: { frequency: 'manual', defaultFetchCount: 50, defaultDateRangeDays: 30 },
  } as Parameters<typeof storage.createProject>[0]);
  Object.assign(stores, { android: [], ios: [], androidDown: false, iosDown: false });
  prompts.length = 0;
  await disconnectAi();
});

const stored = async () => {
  const { storage } = await load();
  return new Map(storage.readProjectReviews(APP).map((r) => [r.review_id, r]));
};

// --- Fetching ---------------------------------------------------------------------------------

test('the first fetch keeps old reviews, from both stores, waiting for the AI', async () => {
  const { pipeline } = await load();
  stores.android = [{ id: 'a1', score: 1, text: 'Checkout crashes every time', date: '2020-05-01T10:00:00Z', replyText: 'Sorry!' }];
  stores.ios = [{ id: 'i1', score: 5, text: 'Love it', date: '2021-01-01T10:00:00Z' }];

  const result = await pipeline.fetchReviews(APP);

  assert.equal(result.pendingCount, 2);
  const reviews = await stored();
  assert.deepEqual([...reviews.keys()].sort(), ['android_a1', 'ios_i1']);
  const android = reviews.get('android_a1')!;
  assert.equal(android.analysis_status, 'PENDING');
  assert.equal(android.is_analyzed, false);
  assert.equal(android.platform, 'Android');
  assert.equal(android.reply_text, 'Sorry!');
  assert.equal(android.engine_type, 'HEURISTIC', 'keyword labels until the AI has read it');
});

test('a store with no reviews is not an error', async () => {
  const { pipeline } = await load();
  const result = await pipeline.fetchReviews(APP);
  assert.equal(result.pendingCount, 0);
  assert.equal((await stored()).size, 0);
});

test('one store that cannot be reached does not stop the other', async () => {
  const { pipeline } = await load();
  stores.androidDown = true;
  stores.ios = [{ id: 'i1', score: 4, text: 'Nice', date: daysAgo(1) }];
  assert.equal((await pipeline.fetchReviews(APP)).pendingCount, 1);
});

test('when no store can be reached, the fetch fails and keeps what was stored', async () => {
  const { pipeline } = await load();
  stores.ios = [{ id: 'i1', score: 4, text: 'Nice', date: daysAgo(1) }];
  await pipeline.fetchReviews(APP);

  Object.assign(stores, { androidDown: true, iosDown: true });
  await assert.rejects(pipeline.fetchReviews(APP), /could not be reached|ulaşılamadı/i);
  assert.ok((await stored()).has('ios_i1'));
});

test('a later fetch keeps analyses, notices edits and never loses a review', async () => {
  const { pipeline } = await load();
  await connectAi();
  answer = answersAll;
  stores.android = [
    { id: 'old', score: 2, text: 'Slow', date: '2020-01-01T00:00:00Z' },
    { id: 'same', score: 1, text: 'Crashes', date: daysAgo(2) },
    { id: 'edit', score: 1, text: 'Crashes on start', date: daysAgo(3) },
  ];
  await pipeline.fetchReviews(APP);
  await pipeline.analyzePendingReviews(APP);

  // A month later the store only shows recent reviews, and one user changed their mind.
  stores.android = [
    { id: 'same', score: 1, text: 'Crashes', date: daysAgo(2) },
    { id: 'edit', score: 4, text: 'Fixed now, thanks', date: daysAgo(1) },
  ];
  const result = await pipeline.fetchReviews(APP);

  assert.equal(result.cachedCount, 1);
  assert.equal(result.pendingCount, 1);
  const reviews = await stored();
  assert.equal(reviews.get('android_same')!.analysis_status, 'UNCHANGED_CACHED');
  assert.equal(reviews.get('android_same')!.engine_type, 'AI');

  const edited = reviews.get('android_edit')!;
  assert.equal(edited.analysis_status, 'PENDING');
  assert.equal(edited.is_edited, true);
  assert.equal(edited.original_text, 'Fixed now, thanks');
  assert.equal(edited.edit_history![0].previous_text, 'Crashes on start');
  assert.equal(edited.edit_history![0].rating_delta, 3);

  assert.ok(reviews.has('android_old'), 'a review the store no longer shows is kept');
});

// --- Analyzing --------------------------------------------------------------------------------

test('the AI analysis replaces the keyword labels, and the prompt carries the review', async () => {
  const { pipeline } = await load();
  await connectAi();
  answer = answersAll;
  stores.android = [{ id: 'a1', score: 1, text: 'Checkout crashes every time', date: daysAgo(1), replyText: 'Sorry!' }];
  await pipeline.fetchReviews(APP);

  const result = await pipeline.analyzePendingReviews(APP);

  assert.deepEqual(result, { processed: 1, remaining: 0, totalPending: 1 });
  assert.match(prompts[0], /Checkout crashes every time/);
  const review = (await stored()).get('android_a1')!;
  assert.equal(review.analysis_status, 'ANALYZED');
  assert.equal(review.engine_type, 'AI');
  assert.equal(review.pm_insight.key_takeaway, 'Checkout is broken for some users');
  assert.equal(review.reply_text, 'Sorry!', 'the store reply is kept');
  assert.equal(review.status, 'OPEN');
});

test('reviews are analyzed in batches', async () => {
  const { pipeline } = await load();
  await connectAi();
  answer = answersAll;
  stores.android = Array.from({ length: 5 }, (_, n) => ({ id: `r${n}`, score: 3, text: `Review ${n}`, date: daysAgo(n + 1) }));
  await pipeline.fetchReviews(APP);

  assert.deepEqual(await pipeline.analyzePendingReviews(APP, 2), { processed: 2, remaining: 3, totalPending: 5 });
  assert.deepEqual(await pipeline.analyzePendingReviews(APP, 10), { processed: 3, remaining: 0, totalPending: 3 });
  assert.deepEqual(await pipeline.analyzePendingReviews(APP), { processed: 0, remaining: 0, totalPending: 0 });
});

test('a busy AI fails the batch and the reviews keep waiting', async () => {
  const { pipeline } = await load();
  await connectAi();
  answer = () => ({ status: 503 });
  stores.android = [{ id: 'a1', score: 1, text: 'Crashes', date: daysAgo(1) }];
  await pipeline.fetchReviews(APP);

  await assert.rejects(pipeline.analyzePendingReviews(APP), { status: 503 });
  assert.equal((await stored()).get('android_a1')!.analysis_status, 'PENDING');
});

test('an answer that is not a list fails the batch and the reviews keep waiting', async () => {
  const { pipeline } = await load();
  await connectAi();
  answer = () => ({ status: 200, content: 'Sorry, I cannot help with that.' });
  stores.android = [{ id: 'a1', score: 1, text: 'Crashes', date: daysAgo(1) }];
  await pipeline.fetchReviews(APP);

  await assert.rejects(pipeline.analyzePendingReviews(APP));
  assert.equal((await stored()).get('android_a1')!.analysis_status, 'PENDING');
});

test('a review the AI left out of its answer keeps waiting instead of getting made-up labels', async () => {
  const { pipeline } = await load();
  await connectAi();
  answer = (ids) => answersAll(ids.filter((id) => id !== 'android_skipped'));
  stores.android = [
    { id: 'read', score: 1, text: 'Crashes', date: daysAgo(1) },
    { id: 'skipped', score: 2, text: 'Hmm', date: daysAgo(2) },
  ];
  await pipeline.fetchReviews(APP);

  const result = await pipeline.analyzePendingReviews(APP);

  const reviews = await stored();
  assert.equal(reviews.get('android_read')!.analysis_status, 'ANALYZED');
  assert.equal(reviews.get('android_skipped')!.analysis_status, 'PENDING');
  assert.equal(reviews.get('android_skipped')!.is_analyzed, false);
  assert.deepEqual(result, { processed: 1, remaining: 1, totalPending: 2 });
});

test('refreshing stops, instead of asking forever, when the AI keeps leaving a review out', async () => {
  const { refresh } = await load();
  await connectAi();
  answer = (ids) => answersAll(ids.filter((id) => id !== 'android_skipped'));
  stores.android = [
    { id: 'read', score: 1, text: 'Crashes', date: daysAgo(1) },
    { id: 'skipped', score: 2, text: 'Hmm', date: daysAgo(2) },
  ];

  const job = await refresh.refreshApp(APP);

  assert.equal(job.stage, 'done');
  assert.equal(job.remaining, 1);
  assert.match(job.error ?? '', /could not read some reviews/);
  assert.equal(prompts.length, 2, 'one batch, then one more try for the review left out');
  assert.equal((await stored()).get('android_read')!.analysis_status, 'ANALYZED');
});

test('without an AI, reviews get keyword labels and are read again once one is connected', async () => {
  const { pipeline } = await load();
  stores.android = [{ id: 'a1', score: 1, text: 'The app crashes when I open it', date: daysAgo(1) }];
  await pipeline.fetchReviews(APP);
  await pipeline.analyzePendingReviews(APP);

  let review = (await stored()).get('android_a1')!;
  assert.equal(review.engine_type, 'HEURISTIC');
  assert.equal(review.primary_category, 'BUG_CRASH');
  assert.equal(review.pm_insight.key_takeaway, '', 'nothing is made up');
  assert.equal(prompts.length, 0, 'no AI was asked');

  await connectAi();
  answer = answersAll;
  await pipeline.requeueKeywordReviews();
  assert.equal((await stored()).get('android_a1')!.analysis_status, 'PENDING');
  await pipeline.analyzePendingReviews(APP);
  review = (await stored()).get('android_a1')!;
  assert.equal(review.engine_type, 'AI');
});
