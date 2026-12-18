import {
  mockExamAttemptRequestSchema,
  mockExamCreateRequestSchema,
  mockExamVerificationRequestSchema,
} from '@proginone/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../../http/errors.ts';
import { jsonBody, limitBody, rowIdParam } from '../../http/routes/input.ts';
import type { MockExamService } from '../../mock-exam/service.ts';

/** `/mock-exams` (D-104, docs/design/ai-system.md#ai-생성-모의고사-d-104). */
export function mockExamRoutes(service: MockExamService) {
  return new Hono<AppEnv>()
    .get('/availability', async (c) => c.json(await service.availability()))
    .get('/', (c) => c.json(service.list()))
    .use(limitBody(3 * 1024 * 1024))
    .post('/', async (c) => {
      const request = mockExamCreateRequestSchema.parse(await jsonBody(c));
      return c.json(await service.create(request), 201);
    })
    .get('/:id', (c) => c.json(service.get(rowIdParam(c.req.param('id')))))
    .post('/:id/start', (c) => c.json(service.start(rowIdParam(c.req.param('id')))))
    .post('/:id/items/:itemId/attempts', async (c) => {
      const request = mockExamAttemptRequestSchema.parse(await jsonBody(c));
      return c.json(
        await service.attempt(
          rowIdParam(c.req.param('id')),
          rowIdParam(c.req.param('itemId')),
          request,
        ),
        201,
      );
    })
    .post('/:id/submit', (c) => c.json(service.submit(rowIdParam(c.req.param('id')))))
    .post('/:id/abandon', (c) => c.json(service.abandon(rowIdParam(c.req.param('id')))))
    .post('/:id/verifications', async (c) => {
      const request = mockExamVerificationRequestSchema.parse(await jsonBody(c));
      return c.json(service.submitVerifications(rowIdParam(c.req.param('id')), request));
    });
}
