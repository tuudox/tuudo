import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveReminder } from '../supabase/functions/water-reminders/adaptive-reminder.mjs';

const preferences = { target_ml: 2000, interval_minutes: 60, start_time: '06:00', end_time: '21:00' };

test('increases reminder frequency when intake is far behind schedule', () => {
  const result = adaptiveReminder(preferences, 12 * 60, 0);
  assert.equal(result.expectedMl, 800);
  assert.equal(result.interval, 15);
  assert.equal(result.suggestedMl, 500);
});

test('keeps the normal interval when intake matches the expected pace', () => {
  const result = adaptiveReminder(preferences, 12 * 60, 800);
  assert.equal(result.interval, 60);
  assert.equal(result.suggestedMl, 250);
});

test('slows reminders when intake is ahead of schedule', () => {
  const result = adaptiveReminder(preferences, 12 * 60, 1600);
  assert.equal(result.interval, 90);
  assert.equal(result.suggestedMl, 250);
});

test('clamps expected intake before the reminder window', () => {
  const result = adaptiveReminder(preferences, 5 * 60, 0);
  assert.equal(result.expectedMl, 0);
  assert.equal(result.interval, 60);
});

test('rejects malformed reminder windows', () => {
  assert.throws(() => adaptiveReminder({ ...preferences, end_time: '05:00' }, 720, 0), RangeError);
});
