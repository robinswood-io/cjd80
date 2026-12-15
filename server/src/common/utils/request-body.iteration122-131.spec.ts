import express, { type Request } from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'bun:test';

import { resolveRequestBody } from './request-body';

type BodyInput =
  | Record<string, unknown>
  | unknown[]
  | string
  | number
  | boolean
  | null
  | undefined
  | (() => void)
  | Map<string, unknown>;

let baseReq: Request | undefined;

function makeRequest(rawBody?: unknown): Request {
  if (!baseReq) {
    throw new Error('Express request fixture not initialized');
  }
  if (rawBody === undefined) {
    Reflect.deleteProperty(baseReq, 'rawBody');
  } else {
    Reflect.set(baseReq, 'rawBody', rawBody);
  }
  return baseReq;
}

describe('resolveRequestBody iteration122-131', () => {
  beforeAll(async () => {
    const app = express();
    app.post('/probe', (req, res) => {
      baseReq = req;
      res.status(200).end();
    });
    await request(app).post('/probe');
  });
  it('iteration122: retourne true quand rawBody JSON est true', () => {
    const body: BodyInput = 'fallback';
    const req = makeRequest('true');

    const result = resolveRequestBody(body, req);

    expect(result).toBe(true);
  });

  it('iteration123: parse un objet JSON vide depuis rawBody', () => {
    const body: BodyInput = null;
    const req = makeRequest('{}');

    const result = resolveRequestBody(body, req);

    expect(result).toEqual({});
  });

  it('iteration124: parse une string JSON vide et ne retombe pas sur body', () => {
    const body: BodyInput = 'fallback';
    const req = makeRequest('""');

    const result = resolveRequestBody(body, req);

    expect(result).toBe('');
  });

  it('iteration125: traite un objet avec clé non énumérable comme vide et parse rawBody', () => {
    const body: Record<string, unknown> = {};
    Object.defineProperty(body, 'hidden', { value: 1, enumerable: false });
    const req = makeRequest('{"fromHidden":true}');

    const result = resolveRequestBody(body, req);

    expect(result).toEqual({ fromHidden: true });
  });

  it('iteration126: garde un objet avec clé énumérable même si la valeur est undefined', () => {
    const body: Record<string, unknown> = { present: undefined };
    const req = makeRequest('{"override":true}');

    const result = resolveRequestBody(body, req);

    expect(result).toBe(body);
  });

  it('iteration127: traite un Map comme body vide et parse rawBody', () => {
    const body: BodyInput = new Map<string, unknown>([['k', 'v']]);
    const req = makeRequest('{"fromMap":true}');

    const result = resolveRequestBody(body, req);

    expect(result).toEqual({ fromMap: true });
  });

  it('iteration128: parse rawBody quand body est une fonction', () => {
    const body: BodyInput = () => undefined;
    const req = makeRequest('{"fromFunction":1}');

    const result = resolveRequestBody(body, req);

    expect(result).toEqual({ fromFunction: 1 });
  });

  it('iteration129: retourne body si rawBody est un type non supporté (symbol)', () => {
    const body: BodyInput = 7;
    const req = makeRequest(Symbol('unsupported'));

    const result = resolveRequestBody(body, req);

    expect(result).toBe(body);
  });

  it('iteration130: retombe sur body quand un Buffer UTF-8 ne contient pas de JSON valide', () => {
    const body: BodyInput = { keep: 'original' };
    const req = makeRequest(Buffer.from([0xff, 0xfe, 0xfd]));

    const result = resolveRequestBody(body, req);

    expect(result).toBe(body);
  });

  it('iteration131: parse un JSON multi-lignes valide depuis rawBody string', () => {
    const body: BodyInput = undefined;
    const req = makeRequest('{\n  "multi": true,\n  "count": 2\n}');

    const result = resolveRequestBody(body, req);

    expect(result).toEqual({ multi: true, count: 2 });
  });
});
