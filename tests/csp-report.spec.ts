import { expect, test } from '@playwright/test';
import handler from '../api/csp-report';
import { MAX_REPORT_BYTES, sanitizeCspReports } from '../src/lib/csp-report';

test('CSP report sanitizer supports browser report formats without retaining URL paths or query strings', () => {
  expect(sanitizeCspReports({
    'csp-report': {
      'effective-directive': 'img-src',
      'blocked-uri': 'https://cdn.example.test/private/photo?token=secret',
      'document-uri': 'https://tuudo.example.test/profile/marcio?email=private',
      disposition: 'report',
    },
  })).toEqual([{
    directive: 'img-src',
    blockedOrigin: 'https://cdn.example.test',
    documentOrigin: 'https://tuudo.example.test',
    disposition: 'report',
  }]);

  expect(sanitizeCspReports([{ body: {
    effectiveDirective: 'connect-src',
    blockedURL: 'inline',
    documentURL: 'https://tuudo.example.test/path',
    disposition: 'enforce',
  } }])).toEqual([{
    directive: 'connect-src',
    blockedOrigin: 'inline',
    documentOrigin: 'https://tuudo.example.test',
    disposition: 'enforce',
  }]);
});

test('CSP report sanitizer rejects malformed and oversized data and caps batches', () => {
  expect(sanitizeCspReports('{')).toEqual([]);
  expect(sanitizeCspReports('x'.repeat(MAX_REPORT_BYTES + 1))).toEqual([]);
  expect(sanitizeCspReports(Array.from({ length: 25 }, () => ({ body: { effectiveDirective: 'script-src' } })))).toHaveLength(20);
});

test('CSP endpoint only accepts POST and returns 204 for reports', () => {
  const request = (method: string, body?: unknown, contentLength?: string) => {
    const response = { statusCode: 0, headers: {} as Record<string, string>, ended: false,
      setHeader(name: string, value: string) { this.headers[name] = value; },
      end() { this.ended = true; },
    };
    handler({ method, body, headers: contentLength ? { 'content-length': contentLength } : {} }, response);
    return response;
  };

  expect(request('GET')).toMatchObject({ statusCode: 405, ended: true, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
  expect(request('POST', {}, String(MAX_REPORT_BYTES + 1))).toMatchObject({ statusCode: 413, ended: true });
  expect(request('POST', { body: { effectiveDirective: 'script-src' } })).toMatchObject({ statusCode: 204, ended: true });
});
