import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { MinIOService } from './minio.service';

interface RecordedCall {
  method: string;
  url: string;
  headers: Record<string, string>;
}

describe('MinIOService (@robinswood/s3-worm SeaweedFS)', () => {
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    'S3_ENDPOINT',
    'S3_PORT',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
    'S3_REGION',
    'MINIO_ENDPOINT',
    'MINIO_PORT',
    'MINIO_EXTERNAL_PORT',
    'MINIO_USE_SSL',
    'MINIO_ACCESS_KEY',
    'MINIO_SECRET_ACCESS_KEY',
    'MINIO_BUCKET_LOAN_ITEMS',
    'MINIO_BUCKET_ASSETS',
  ];
  let restoreFetch: (() => void) | null = null;

  function stubFetch(handler: (call: RecordedCall) => Promise<Response>): RecordedCall[] {
    const originalFetch = globalThis.fetch;
    const calls: RecordedCall[] = [];
    const stub = Object.assign(
      async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const method = (init?.method ?? 'GET').toUpperCase();
        const rawHeaders = init?.headers;
        const headers: Record<string, string> = {};
        if (rawHeaders instanceof Headers) {
          rawHeaders.forEach((v, k) => {
            headers[k.toLowerCase()] = v;
          });
        } else if (rawHeaders && !Array.isArray(rawHeaders)) {
          for (const [k, v] of Object.entries(rawHeaders)) {
            if (typeof v === 'string') headers[k.toLowerCase()] = v;
          }
        }
        const call: RecordedCall = { method, url, headers };
        calls.push(call);
        return handler(call);
      },
      { preconnect: originalFetch.preconnect },
    );
    globalThis.fetch = stub;
    restoreFetch = () => {
      globalThis.fetch = originalFetch;
    };
    return calls;
  }

  beforeEach(() => {
    for (const k of envKeys) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    process.env['S3_ENDPOINT'] = 'http://172.18.0.1:8333';
    process.env['S3_ACCESS_KEY_ID'] = 'test-access-key';
    process.env['S3_SECRET_ACCESS_KEY'] = 'test-secret-key';
    process.env['S3_REGION'] = 'eu-west-3';
    process.env['MINIO_BUCKET_LOAN_ITEMS'] = 'loan-items';
    process.env['MINIO_BUCKET_ASSETS'] = 'assets';
  });

  afterEach(() => {
    restoreFetch?.();
    restoreFetch = null;
    for (const k of envKeys) {
      const prev = savedEnv[k];
      if (prev === undefined) delete process.env[k];
      else process.env[k] = prev;
    }
  });

  it('initializes SeaweedS3WormClient and creates default buckets', async () => {
    const calls = stubFetch(async (call) => {
      if (call.method === 'GET' && call.url.endsWith('/')) {
        return new Response('<ListAllMyBucketsResult><Buckets><Bucket><Name>loan-items</Name></Bucket></Buckets></ListAllMyBucketsResult>', { status: 200 });
      }
      if (call.method === 'PUT') {
        return new Response('', { status: 200 });
      }
      return new Response('', { status: 404 });
    });

    const service = new MinIOService();
    await service.initialize();

    expect(calls.some((c) => c.method === 'PUT' && c.url.endsWith('/loan-items'))).toBe(true);
    expect(calls.some((c) => c.method === 'PUT' && c.url.endsWith('/assets'))).toBe(true);
    expect(service.loanItemsBucket).toBe('loan-items');
    expect(service.assetsBucket).toBe('assets');
  });

  it('uploads, reads stream, and deletes objects through SeaweedFS S3', async () => {
    const payload = Buffer.from('hello-komuno-s3');
    const calls = stubFetch(async (call) => {
      if (call.method === 'PUT') {
        return new Response('', { status: 200, headers: { etag: '"abc"' } });
      }
      if (call.method === 'GET' && call.url.endsWith('/loan-items/photo.jpg')) {
        return new Response(payload, { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      if (call.method === 'GET' && call.url.endsWith('/')) {
        return new Response('<ListAllMyBucketsResult><Buckets></Buckets></ListAllMyBucketsResult>', { status: 200 });
      }
      if (call.method === 'DELETE') {
        return new Response('', { status: 204 });
      }
      return new Response('', { status: 404 });
    });

    const service = new MinIOService();
    await service.uploadFile('loan-items', 'photo.jpg', payload, 'image/jpeg');
    expect(calls.some((c) => c.method === 'PUT' && c.url.endsWith('/loan-items/photo.jpg'))).toBe(true);

    const stream = await service.getObjectStream('loan-items', 'photo.jpg');
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).toString('utf8')).toBe('hello-komuno-s3');

    await service.deleteFile('loan-items', 'photo.jpg');
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/loan-items/photo.jpg'))).toBe(true);
  });

  it('reports healthy status and bucket list via healthCheck', async () => {
    stubFetch(async (call) => {
      if (call.method === 'GET' && call.url.endsWith('/')) {
        return new Response(
          '<ListAllMyBucketsResult><Buckets><Bucket><Name>loan-items</Name></Bucket><Bucket><Name>assets</Name></Bucket></Buckets></ListAllMyBucketsResult>',
          { status: 200 },
        );
      }
      return new Response('', { status: 200 });
    });

    const service = new MinIOService();
    const health = await service.healthCheck();

    expect(health.status).toBe('healthy');
    expect(health.connected).toBe(true);
    expect(health.buckets).toEqual(['loan-items', 'assets']);
    expect(service.getPhotoUrl('a.png')).toBe('http://172.18.0.1:8333/loan-items/a.png');
    expect(service.getAssetUrl('logo.png')).toBe('http://172.18.0.1:8333/assets/logo.png');
  });

  it('returns unhealthy when S3 endpoint fails', async () => {
    stubFetch(async () => new Response('error', { status: 503 }));

    const service = new MinIOService();
    const health = await service.healthCheck();

    expect(health.status).toBe('unhealthy');
    expect(health.connected).toBe(false);
    expect(typeof health.error).toBe('string');
  });
});
