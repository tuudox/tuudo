function minutes(value) {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : -1;
}

export function adaptiveReminder(pref, currentMinute, totalMl) {
  const start = minutes(pref.start_time);
  const end = minutes(pref.end_time);
  const duration = end - start;
  if (start < 0 || duration <= 0 || !Number.isFinite(currentMinute) || !Number.isFinite(totalMl) || totalMl < 0) {
    throw new RangeError('Invalid water reminder inputs');
  }

  const elapsed = Math.max(0, Math.min(duration, currentMinute - start));
  const expected = pref.target_ml * elapsed / duration;
  const pace = expected > 0 ? totalMl / expected : 1;
  const baseInterval = Math.max(15, Number(pref.interval_minutes) || 60);
  let interval = baseInterval;
  if (pace < 0.5) interval = 15;
  else if (pace < 0.75) interval = Math.max(15, Math.round(baseInterval / 2 / 15) * 15);
  else if (pace > 1.15) interval = Math.min(180, Math.ceil(baseInterval * 1.5 / 15) * 15);
  const remaining = Math.max(0, pref.target_ml - totalMl);
  const remainingWindow = Math.max(15, end - currentMinute);
  const remindersLeft = Math.max(1, Math.floor(remainingWindow / interval));
  const calculatedMl = Math.max(250, Math.min(500, Math.ceil(remaining / remindersLeft / 50) * 50));
  const suggestedMl = pace < 0.5 && remaining > 0 ? 500 : pace < 0.75 && remaining > 0 ? (calculatedMl >= 375 ? 500 : 250) : 250;
  return { interval, expectedMl: Math.round(expected), pace, suggestedMl };
}
