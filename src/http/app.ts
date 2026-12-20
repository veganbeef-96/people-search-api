import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify, { type FastifyInstance } from 'fastify';
import { GenreNotFoundError, ValidationError } from '../domain/errors.js';
import type { PeopleService } from '../services/people-service.js';

const OPENAPI_PATH = fileURLToPath(new URL('../../openapi.yaml', import.meta.url));

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

export interface AppOptions {
  service: PeopleService;
  logLevel?: string;
}

export function buildApp({ service, logLevel = 'silent' }: AppOptions): FastifyInstance {
  const app = Fastify({
    logger: { level: logLevel },
    // Match the OpenAPI contract strictly: reject (don't strip) unknown body
    // properties and don't coerce types (e.g. 42 -> "42").
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });

  app.setErrorHandler((err: unknown, req, reply) => {
    if (err instanceof ValidationError) {
      return reply.code(400).send(errorBody(err.code, err.message));
    }
    if (err instanceof GenreNotFoundError) {
      return reply.code(404).send(errorBody(err.code, err.message));
    }
    // Fastify schema-validation and body-parse errors carry a 4xx statusCode.
    const { statusCode, message } = err as { statusCode?: number; message?: string };
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send(errorBody('BAD_REQUEST', message ?? 'Bad request'));
    }
    req.log.error({ err }, 'unhandled error');
    // Never leak internals to the client.
    return reply.code(500).send(errorBody('INTERNAL_ERROR', 'Internal server error'));
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.code(404).send(errorBody('NOT_FOUND', 'Route not found')),
  );

  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/openapi.yaml', async (_req, reply) =>
    reply.type('application/yaml').send(readFileSync(OPENAPI_PATH, 'utf8')),
  );

  app.get<{ Querystring: { q: string } }>(
    '/v1/search',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['q'],
          properties: { q: { type: 'string', minLength: 1, maxLength: 200 } },
        },
      },
    },
    async (req) => {
      if (req.query.q.trim() === '') throw new ValidationError('q must not be blank');
      return service.search(req.query.q);
    },
  );

  app.post<{ Params: { genre: string }; Body: { artist: string } }>(
    '/v1/genres/:genre/artists',
    {
      schema: {
        params: {
          type: 'object',
          required: ['genre'],
          properties: { genre: { type: 'string', minLength: 1 } },
        },
        body: {
          type: 'object',
          required: ['artist'],
          additionalProperties: false,
          properties: { artist: { type: 'string', minLength: 1, maxLength: 200 } },
        },
      },
    },
    async (req, reply) => {
      const result = service.addMusicArtist(req.params.genre, req.body.artist);
      return reply.code(result.added ? 201 : 200).send(result);
    },
  );

  return app;
}
