// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAnonymousSessionId } from './anonymousSession';

const VALID_UUID = 'b4f6a565-9b97-4b18-b8b9-aa7e27c47423';

describe('getAnonymousSessionId', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('reemplaza un id local corrupto por un UUID aceptado por el backend', () => {
    localStorage.setItem('mv_session_id', 'legacy-session');
    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => VALID_UUID) });

    expect(getAnonymousSessionId()).toBe(VALID_UUID);
    expect(localStorage.getItem('mv_session_id')).toBe(VALID_UUID);
  });
});
