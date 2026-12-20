import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/http/app.js';
import { freshService } from './helpers.js';

let app: FastifyInstance;
beforeEach(() => {
  app = buildApp({ service: freshService() });
});
afterEach(async () => {
  await app.close();
});

const search = (q: string) =>
  app.inject({ method: 'GET', url: `/v1/search?q=${encodeURIComponent(q)}` });
const addArtist = (genre: string, payload: unknown) =>
  app.inject({ method: 'POST', url: `/v1/genres/${encodeURIComponent(genre)}/artists`, payload: payload as object });

describe('GET /v1/search', () => {
  it('returns scored results', async () => {
    const res = await search('ed');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.json()[0]).toEqual({ name: 'Eddy Verde', score: 6, matches: ['name', 'artists'] });
  });

  it('returns 200 and [] when nothing matches', async () => {
    const res = await search('zzzz');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
  });

  it('400s when q is missing', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/search' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('BAD_REQUEST');
  });

  it('400s when q is empty or blank', async () => {
    expect((await search('')).statusCode).toBe(400);
    expect((await search('   ')).statusCode).toBe(400);
  });

  it('400s when q is too long', async () => {
    expect((await search('a'.repeat(201))).statusCode).toBe(400);
  });
});

describe('POST /v1/genres/:genre/artists', () => {
  it('adds an artist (201) and search reflects it', async () => {
    const res = await addArtist('Classical', { artist: 'Beethoven' });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ genre: 'Classical', artist: 'Beethoven', added: true });

    const found = await search('beethoven');
    expect(found.json()).toEqual([{ name: 'Bonnie Wang', score: 2, matches: ['artists'] }]);
  });

  it('is idempotent: duplicate returns 200 with added=false', async () => {
    await addArtist('Classical', { artist: 'Beethoven' });
    const res = await addArtist('classical', { artist: 'BEETHOVEN' });
    expect(res.statusCode).toBe(200);
    expect(res.json().added).toBe(false);
  });

  it('404s for an unknown genre', async () => {
    const res = await addArtist('Polka', { artist: 'X' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('GENRE_NOT_FOUND');
  });

  it('400s for a missing, blank or non-string artist', async () => {
    expect((await addArtist('Rock', {})).statusCode).toBe(400);
    expect((await addArtist('Rock', { artist: '   ' })).statusCode).toBe(400);
    expect((await addArtist('Rock', { artist: 42 })).statusCode).toBe(400);
  });

  it('rejects unknown body properties', async () => {
    expect((await addArtist('Rock', { artist: 'X', extra: 1 })).statusCode).toBe(400);
  });

  it('400s on malformed JSON', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/genres/Rock/artists',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBeDefined();
  });
});

describe('misc routes', () => {
  it('GET /health', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('serves the OpenAPI spec', async () => {
    const res = await app.inject({ method: 'GET', url: '/openapi.yaml' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatch(/^openapi: 3\.0\.3/);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
