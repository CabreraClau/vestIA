import type { AnalyticsEventRepository } from '../../infrastructure/database/repositories/AnalyticsEventRepository.js';
import {
  isAnalyticsEventType,
  type AnalyticsEvent,
  type AnalyticsMetadata,
} from '../../domain/analytics/AnalyticsEvent.js';
import { AppError } from '../../shared/errors/AppError.js';

/** Tamaño máximo aproximado del metadata serializado. */
const MAX_METADATA_BYTES = 2048;

/**
 * Claves sensibles prohibidas en metadata (match por inclusión, case-insensitive).
 * Evita guardar PII o datos identificatorios del usuario final.
 */
const FORBIDDEN_KEY_FRAGMENTS = [
  'name',
  'nombre',
  'apellido',
  'lastname',
  'email',
  'mail',
  'phone',
  'telefono',
  'tel',
  'ip',
  'image',
  'imagen',
  'photo',
  'foto',
  'face',
  'biometric',
  'biometr',
  'dni',
  'document',
  'address',
  'direccion',
  'token',
  'password',
];

export interface TrackAnalyticsEventInput {
  storeId?: string;
  garmentId?: string;
  tryOnRequestId?: string;
  sessionId: string;
  eventType: string;
  metadata?: unknown;
}

/**
 * Caso de uso: registrar un evento del funnel.
 *
 * Valida eventType y metadata (objeto plano, sin claves sensibles, sin anidar
 * y bajo el límite de tamaño). La analítica NUNCA debe romper el flujo del
 * usuario: el manejo de no-op/fallos vive en el controller, pero las
 * validaciones de entrada que sí son errores del cliente se lanzan acá.
 */
export class TrackAnalyticsEventUseCase {
  constructor(private readonly repository: AnalyticsEventRepository) {}

  async execute(input: TrackAnalyticsEventInput): Promise<void> {
    if (typeof input.sessionId !== 'string' || input.sessionId.trim().length === 0) {
      throw new AppError('Falta sessionId.', 400);
    }
    if (!isAnalyticsEventType(input.eventType)) {
      throw new AppError('eventType inválido.', 400);
    }

    const metadata = this.validateMetadata(input.metadata);

    const event: AnalyticsEvent = {
      storeId: input.storeId,
      garmentId: input.garmentId,
      tryOnRequestId: input.tryOnRequestId,
      sessionId: input.sessionId.trim(),
      eventType: input.eventType,
      metadata,
    };

    await this.repository.insert(event);
  }

  /**
   * Valida metadata: debe ser objeto plano, sin arrays ni objetos anidados,
   * sin claves sensibles y por debajo del tamaño máximo. Devuelve undefined si
   * no vino metadata.
   */
  private validateMetadata(raw: unknown): AnalyticsMetadata | undefined {
    if (raw === undefined || raw === null) {
      return undefined;
    }

    if (typeof raw !== 'object' || Array.isArray(raw)) {
      throw new AppError('metadata debe ser un objeto plano.', 400);
    }

    const entries = Object.entries(raw as Record<string, unknown>);
    const clean: AnalyticsMetadata = {};

    for (const [key, value] of entries) {
      const lowerKey = key.toLowerCase();
      if (FORBIDDEN_KEY_FRAGMENTS.some((fragment) => lowerKey.includes(fragment))) {
        throw new AppError('metadata contiene una clave no permitida.', 400);
      }

      const isPrimitive =
        value === null ||
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean';

      if (!isPrimitive) {
        throw new AppError('metadata no admite arrays ni objetos anidados.', 400);
      }

      clean[key] = value;
    }

    if (JSON.stringify(clean).length > MAX_METADATA_BYTES) {
      throw new AppError('metadata excede el tamaño máximo permitido.', 400);
    }

    return clean;
  }
}
