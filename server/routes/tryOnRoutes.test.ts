import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { TryOnController } from '../controllers/TryOnController.js';
import { TRY_ON_COOLDOWN_LOCAL } from '../middleware/tryOnProtection.js';
import { createTryOnRouter } from './tryOnRoutes.js';

const SESSION_A = 'a9d06a4d-d63a-4f7d-94a0-7e75822490a1';

function createTestApp(
  handleTryOn: TryOnController['handleTryOn'],
  limits = { windowMs: 60_000, maxPerIp: 100, maxPerSession: 100 },
) {
  const app = express();
  const controller = { handleTryOn } as TryOnController;
  app.use('/api', createTryOnRouter(controller, limits));
  return app;
}

function postPhoto(app: ReturnType<typeof createTestApp>, sessionId = SESSION_A) {
  return request(app)
    .post('/api/try-on')
    .set('X-Session-Id', sessionId)
    .field('garmentId', 'garment-1')
    .attach('userPhoto', Buffer.from('image'), {
      filename: 'photo.jpg',
      contentType: 'image/jpeg',
    });
}

describe('POST /api/try-on protections', () => {
  it('rechaza una sesión inválida antes de invocar al controller', async () => {
    const handle = vi.fn();
    const response = await postPhoto(createTestApp(handle), 'not-a-uuid');

    expect(response.status).toBe(400);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(handle).not.toHaveBeenCalled();
  });

  it('limita por sesión', async () => {
    const handle = vi.fn(async (_req, res) => {
      res.status(200).json({ status: 'success' });
    }) as TryOnController['handleTryOn'];
    const app = createTestApp(handle, {
      windowMs: 60_000,
      maxPerIp: 100,
      maxPerSession: 1,
    });

    expect((await postPhoto(app)).status).toBe(200);
    expect((await postPhoto(app)).status).toBe(429);
    expect(handle).toHaveBeenCalledOnce();
  });

  it('impide dos generaciones simultáneas para la misma sesión', async () => {
    let releaseFirst!: () => void;
    let markEntered!: () => void;
    const entered = new Promise<void>((resolve) => {
      markEntered = resolve;
    });
    const blocker = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const handle = vi.fn(async (_req, res) => {
      markEntered();
      await blocker;
      res.status(200).json({ status: 'success' });
    }) as TryOnController['handleTryOn'];
    const app = createTestApp(handle);

    const first = postPhoto(app).then((response) => response);
    await entered;
    const second = await postPhoto(app);
    expect(second.status).toBe(409);

    releaseFirst();
    expect((await first).status).toBe(200);
    expect(handle).toHaveBeenCalledOnce();
  });

  it('mantiene un cooldown si la cancelación remota fue incierta', async () => {
    const handle = vi.fn(async (_req, res) => {
      res.locals[TRY_ON_COOLDOWN_LOCAL] = 60_000;
      res.status(502).json({ status: 'error' });
    }) as TryOnController['handleTryOn'];
    const app = createTestApp(handle);

    expect((await postPhoto(app)).status).toBe(502);
    const retry = await postPhoto(app);
    expect(retry.status).toBe(409);
    expect(retry.headers['retry-after']).toBe('60');
    expect(retry.body.message).toContain('Esperá');
    expect(handle).toHaveBeenCalledOnce();
  });
});
