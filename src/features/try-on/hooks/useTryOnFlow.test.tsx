// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Garment } from '@/domain/garment/Garment';

const { generateTryOnResult } = vi.hoisted(() => ({
  generateTryOnResult: vi.fn(),
}));

vi.mock('@/services/try-on/tryOnServiceInstance', () => ({
  tryOnService: { generateTryOnResult },
}));

import { useTryOnFlow } from './useTryOnFlow';

const garment: Garment = {
  id: 'garment-1',
  name: 'Vestido',
  type: 'Vestido',
  color: 'Beige',
  description: 'Demo',
  imageUrl: 'https://example.com/garment.jpg',
};

describe('useTryOnFlow', () => {
  beforeEach(() => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:preview'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
  });

  it('bloquea dos submits ocurridos antes del siguiente render', async () => {
    let resolveGeneration!: (value: {
      status: 'success';
      resultImageUrl: string;
      message: string;
    }) => void;
    generateTryOnResult.mockReturnValue(
      new Promise((resolve) => {
        resolveGeneration = resolve;
      }),
    );
    const { result } = renderHook(() => useTryOnFlow());
    const file = new File(['image'], 'photo.jpg', { type: 'image/jpeg' });

    act(() => result.current.selectPhoto(file));
    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = result.current.submit(garment);
      second = result.current.submit(garment);
    });

    expect(generateTryOnResult).toHaveBeenCalledOnce();
    resolveGeneration({
      status: 'success',
      resultImageUrl: 'data:image/jpeg;base64,eA==',
      message: 'ok',
    });
    await act(async () => {
      await Promise.all([first, second]);
    });
    expect(result.current.status).toBe('success');
  });

  it('respeta el cooldown del backend antes de permitir otro submit', async () => {
    generateTryOnResult.mockResolvedValue({
      status: 'error',
      message: 'La cancelación todavía puede estar en curso.',
      retryAfterMs: 60_000,
    });
    const { result, unmount } = renderHook(() => useTryOnFlow());
    const file = new File(['image'], 'photo.jpg', { type: 'image/jpeg' });

    act(() => result.current.selectPhoto(file));
    await act(async () => {
      await result.current.submit(garment);
    });

    expect(result.current.status).toBe('error');
    expect(result.current.retryAfterMs).toBe(60_000);
    await act(async () => {
      await result.current.submit(garment);
    });
    expect(generateTryOnResult).toHaveBeenCalledOnce();
    unmount();
  });
});
