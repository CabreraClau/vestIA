import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createRequestId } from '../shared/utils/createRequestId.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const TRY_ON_SESSION_HEADER = 'x-session-id';
export const TRY_ON_SESSION_LOCAL = 'tryOnSessionId';
export const TRY_ON_COOLDOWN_LOCAL = 'tryOnCooldownMs';

export interface TryOnProtectionOptions {
  windowMs: number;
  maxPerIp: number;
  maxPerSession: number;
}

export function createTryOnRateLimiters(
  options: TryOnProtectionOptions,
): { ipLimiter: RequestHandler; sessionLimiter: RequestHandler } {
  const common = {
    windowMs: options.windowMs,
    standardHeaders: 'draft-7' as const,
    legacyHeaders: false,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({
        requestId: createRequestId(),
        status: 'error',
        message: 'Alcanzaste el límite de pruebas. Esperá unos minutos antes de intentar otra vez.',
      });
    },
  };

  return {
    // El keyGenerator predeterminado maneja correctamente direcciones IPv6.
    ipLimiter: rateLimit({ ...common, limit: options.maxPerIp }),
    sessionLimiter: rateLimit({
      ...common,
      limit: options.maxPerSession,
      keyGenerator: (_req, res) => String(res.locals[TRY_ON_SESSION_LOCAL]),
    }),
  };
}

/** Valida el UUID antes de que multer acepte y cargue la imagen en memoria. */
export function validateTryOnSession(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const raw = req.header(TRY_ON_SESSION_HEADER)?.trim().toLowerCase() ?? '';
  if (!UUID_PATTERN.test(raw)) {
    res.status(400).json({
      requestId: createRequestId(),
      status: 'error',
      message: 'La sesión de la prueba virtual no es válida. Recargá la página e intentá de nuevo.',
    });
    return;
  }

  res.locals[TRY_ON_SESSION_LOCAL] = raw;
  next();
}

/** Registro local que impide dos generaciones pagas simultáneas por sesión. */
export class SessionGenerationGuard {
  private readonly activeSessions = new Set<string>();
  private readonly cooldownUntil = new Map<string, number>();

  tryAcquire(sessionId: string): 'acquired' | 'active' | 'cooldown' {
    if (this.activeSessions.has(sessionId)) {
      return 'active';
    }

    const until = this.cooldownUntil.get(sessionId) ?? 0;
    if (until > Date.now()) {
      return 'cooldown';
    }
    this.cooldownUntil.delete(sessionId);
    this.activeSessions.add(sessionId);
    return 'acquired';
  }

  getCooldownRemainingMs(sessionId: string): number {
    return Math.max(0, (this.cooldownUntil.get(sessionId) ?? 0) - Date.now());
  }

  release(sessionId: string, cooldownMs = 0): void {
    this.activeSessions.delete(sessionId);
    if (cooldownMs > 0) {
      const expiresAt = Date.now() + cooldownMs;
      this.cooldownUntil.set(sessionId, expiresAt);

      // Evita retener para siempre UUIDs que nunca vuelvan a intentar. La
      // igualdad protege un cooldown más nuevo frente a un timer anterior.
      const cleanupTimer = setTimeout(() => {
        if (this.cooldownUntil.get(sessionId) === expiresAt) {
          this.cooldownUntil.delete(sessionId);
        }
      }, cooldownMs);
      cleanupTimer.unref();
    }
  }
}
