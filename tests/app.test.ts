import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

// Must be set before anything that reads the data folder is loaded.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vocus-test-'));
process.env.VOCUS_DATA_DIR = dir;
delete process.env.GEMINI_API_KEY;
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const load = async () => ({
  settings: await import('../src/lib/app-settings'),
  storage: await import('../src/lib/storage'),
  demo: await import('../src/lib/demo'),
  i18n: await import('../src/lib/i18n'),
  scheduler: await import('../src/lib/scheduler'),
  offline: await import('../src/lib/ai-client'),
});

test('texts follow the chosen language', async () => {
  const { settings, i18n } = await load();
  settings.updateAppSettings({ lang: 'tr' });
  assert.equal(i18n.t('{0} yorum', 1), '1 yorum');
  assert.equal(i18n.percent(40), '%40');
  settings.updateAppSettings({ lang: 'en' });
  assert.equal(i18n.t('{0} yorum', 1), '1 review');
  assert.equal(i18n.t('{0} yorum', 21), '21 reviews');
  assert.equal(i18n.percent(40), '40%');
  assert.equal(i18n.t('çevirisi olmayan metin'), 'çevirisi olmayan metin');
});

test('a password change signs everyone out', async () => {
  const { settings } = await load();
  settings.setPassword('correct horse');
  assert.equal(settings.checkPassword('correct horse'), true);
  assert.equal(settings.checkPassword('wrong horse'), false);
  const { value } = settings.createSession();
  assert.equal(settings.isValidSession(value), true);
  assert.equal(settings.isValidSession(`9${value}`), false);
  settings.setPassword('another one');
  assert.equal(settings.isValidSession(value), false);
  settings.setPassword(null);
  assert.equal(settings.hasPassword(), false);
});

test('removing an app deletes its files and nobody else’s', async () => {
  const { storage, demo } = await load();
  assert.equal(demo.addDemoApp(), true);
  assert.equal(demo.addDemoApp(), false);
  storage.saveProjectReviews('demo_2', []);
  storage.deleteProject('demo');
  assert.equal(storage.getProjectById('demo'), undefined);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'projects')), ['demo_2_reviews.json']);
});

test('a fetch never loses stored reviews', async () => {
  const { storage } = await load();
  const review = (review_id: string, date: string, rating = 5) => ({ review_id, date, rating }) as Parameters<typeof storage.keepReviewHistory>[0][number];
  const merged = storage.keepReviewHistory([review('b', '2026-02-01', 1), review('c', '2026-03-01')], [review('a', '2026-01-01'), review('b', '2026-02-01', 5)]);
  assert.deepEqual(merged.map((r) => [r.review_id, r.rating]), [['c', 5], ['b', 1], ['a', 5]]);
});

test('automatic fetching waits for its turn', async () => {
  const { scheduler } = await load();
  const now = Date.parse('2026-01-02T12:00:00Z');
  const app = (frequency: string, lastPolledAt: string, iosAppId = '1') =>
    ({ id: 'x', iosAppId, androidPackageName: '', createdAt: '2026-01-01T00:00:00Z', ingestion: { frequency, lastPolledAt } }) as unknown as Parameters<typeof scheduler.isDue>[0];
  assert.equal(scheduler.isDue(app('daily', '2026-01-01T11:00:00Z'), now), true);
  assert.equal(scheduler.isDue(app('daily', '2026-01-01T13:00:00Z'), now), false);
  assert.equal(scheduler.isDue(app('every_6h', '2026-01-02T05:00:00Z'), now), true);
  assert.equal(scheduler.isDue(app('manual', '2025-01-01T00:00:00Z'), now), false);
  assert.equal(scheduler.isDue(app('daily', '2025-01-01T00:00:00Z', ''), now), false);
});

test('without AI, reviews are sorted but nothing is made up', async () => {
  const { offline } = await load();
  const analyze = (text: string, rating: number) =>
    offline.analyzeReviewOffline({ review_id: '1', platform: 'iOS', app_name: '', app_id: '', user_name: '', rating, date: '2026-01-01', text, app_version: '1' });
  assert.equal(analyze('The app crashes when I open it', 1).primary_category, 'BUG_CRASH');
  assert.equal(analyze('Please add a widget', 4).primary_category, 'FEATURE_REQUEST');
  assert.equal(analyze('Harika bir uygulama', 5).primary_category, 'PRAISE');
  assert.equal(analyze('The app crashes when I open it', 1).pm_insight.key_takeaway, '');
});

test('Feature Lab recognises the same apps when one store is missing', async () => {
  const { isSameSelection } = await import('../src/lib/competitors');
  const keys = (...list: string[]) => list.map((key) => ({ key }));
  assert.equal(isSameSelection(keys('1|', '2|com.b'), keys('2|', '1|com.a')), true);
  assert.equal(isSameSelection(keys('1|com.a'), keys('3|com.c')), false);
  assert.equal(isSameSelection(keys('1|'), keys('1|', '2|')), false);
});
