import { randomUUID } from 'node:crypto';

/** Genera un identificador único para correlacionar cada request. */
export function createRequestId(): string {
  return randomUUID();
}
