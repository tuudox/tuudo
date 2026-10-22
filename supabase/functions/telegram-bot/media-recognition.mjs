export function parseImageReceipt(text, fallbackDate) {
  try {
    const parsed = JSON.parse(text);
    const cents = Number(parsed.amount_cents);
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > 100_000_000) return null;
    const title = typeof parsed.merchant === 'string' ? parsed.merchant.trim().slice(0, 120) : '';
    if (!title || typeof parsed.confidence !== 'number' || parsed.confidence < 0.65) return null;
    const candidate = typeof parsed.date === 'string' ? parsed.date : '';
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? new Date(`${candidate}T12:00:00Z`) : null;
    const date = parsedDate && !Number.isNaN(parsedDate.valueOf()) && parsedDate.toISOString().slice(0, 10) === candidate ? candidate : fallbackDate;
    return { title, cents, date, notes: typeof parsed.notes === 'string' ? parsed.notes.slice(0, 500) : '', status: 'pago' };
  } catch {
    return null;
  }
}
