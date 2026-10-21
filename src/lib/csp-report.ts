const MAX_REPORT_BYTES = 16_384;
const MAX_REPORTS_PER_REQUEST = 20;

export interface SanitizedCspReport {
  directive: string | null;
  blockedOrigin: string | null;
  documentOrigin: string | null;
  disposition: 'enforce' | 'report' | null;
}

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function origin(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  if (['inline', 'eval', 'wasm-eval', 'trusted-types-sink', 'trusted-types-policy'].includes(value)) return value;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.origin : null;
  } catch {
    return null;
  }
}

function directive(value: unknown): string | null {
  return typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}$/i.test(value) ? value : null;
}

export function sanitizeCspReports(input: unknown): SanitizedCspReport[] {
  const serialized = typeof input === 'string' ? input : JSON.stringify(input ?? null);
  if (typeof serialized !== 'string' || new TextEncoder().encode(serialized).length > MAX_REPORT_BYTES) return [];

  let parsed: unknown;
  try {
    parsed = typeof input === 'string' ? JSON.parse(input) : input;
  } catch {
    return [];
  }

  const entries = Array.isArray(parsed) ? parsed.slice(0, MAX_REPORTS_PER_REQUEST) : [parsed];
  return entries.flatMap((entry) => {
    const outer = object(entry);
    const report = object(outer?.['csp-report']) ?? object(outer?.body) ?? outer;
    if (!report) return [];

    const value = (legacy: string, modern: string) => report[legacy] ?? report[modern];
    const rawDisposition = report.disposition;
    const sanitized = {
      directive: directive(value('effective-directive', 'effectiveDirective') ?? value('violated-directive', 'violatedDirective')),
      blockedOrigin: origin(value('blocked-uri', 'blockedURL') ?? report.blockedURI),
      documentOrigin: origin(value('document-uri', 'documentURL') ?? report.documentURI),
      disposition: rawDisposition === 'enforce' || rawDisposition === 'report' ? rawDisposition : null,
    } satisfies SanitizedCspReport;
    return sanitized.directive || sanitized.blockedOrigin || sanitized.documentOrigin ? [sanitized] : [];
  });
}

export { MAX_REPORT_BYTES };
