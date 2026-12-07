import { MAX_REPORT_BYTES, sanitizeCspReports } from '../src/lib/csp-report.js';

interface ReportRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ReportResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(): void;
}

export default function handler(req: ReportRequest, res: ReportResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.statusCode = 405;
    res.end();
    return;
  }

  const contentLength = Number(req.headers?.['content-length'] ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REPORT_BYTES) {
    res.statusCode = 413;
    res.end();
    return;
  }

  const reports = sanitizeCspReports(req.body);
  for (const report of reports) console.warn('CSP_REPORT', report);
  res.statusCode = 204;
  res.end();
}
