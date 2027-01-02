import { request } from 'http';

/** Minimal `fetch` for local HTTP servers: the Jest preset replaces the real one. */
export const nodeFetch = ((input: RequestInfo | URL, init: RequestInit = {}) =>
  new Promise<Response>((resolve, reject) => {
    const headers: Record<string, string> = {};
    new Headers(init.headers).forEach((value, name) => {
      headers[name] = value;
    });
    const outgoing = request(String(input), { method: init.method ?? 'GET', headers }, (incoming) => {
      const chunks: Buffer[] = [];
      incoming.on('data', (chunk) => chunks.push(chunk));
      incoming.on('end', () => {
        const text = Buffer.concat(chunks).toString();
        const status = incoming.statusCode ?? 0;
        resolve({
          ok: status >= 200 && status < 300,
          status,
          statusText: incoming.statusMessage ?? '',
          headers: new Headers(incoming.headers as Record<string, string>),
          text: async () => text,
          json: async () => JSON.parse(text),
        } as Response);
      });
    });
    outgoing.on('error', reject);
    outgoing.end(init.body ? String(init.body) : undefined);
  })) as typeof fetch;
