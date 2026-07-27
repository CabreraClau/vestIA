import { describe, expect, it, vi } from 'vitest';
import type { TryOnGarmentCatalog } from '../ports/TryOnGarmentCatalog.js';
import type { AiImageProvider } from '../../infrastructure/ai/AiImageProvider.js';
import { GenerateTryOnUseCase, type TryOnPersistence } from './GenerateTryOnUseCase.js';

const catalog: TryOnGarmentCatalog = {
  findActiveById: async () => ({
    id: 'garment-1',
    imageUrl: 'https://example.com/garment.jpg',
    category: 'vestido',
  }),
};

const request = {
  userPhoto: {
    buffer: Buffer.from('photo'),
    mimeType: 'image/jpeg',
    sizeBytes: 5,
  },
  garmentId: 'garment-1',
  sessionId: 'a9d06a4d-d63a-4f7d-94a0-7e75822490a1',
};

describe('GenerateTryOnUseCase', () => {
  it('nunca vuelve a llamar al proveedor cuando este falla', async () => {
    const generate = vi.fn().mockRejectedValue(new Error('provider-down'));
    const provider: AiImageProvider = {
      name: 'fal',
      model: 'fal-ai/fashn/tryon/v1.6',
      generateTryOnImage: generate,
    };
    const useCase = new GenerateTryOnUseCase(provider, catalog);

    const result = await useCase.execute(request);

    expect(result.status).toBe('error');
    expect(generate).toHaveBeenCalledOnce();
  });

  it('si falla el registro, continúa sin persistencia y genera una sola vez', async () => {
    const generate = vi.fn().mockResolvedValue({
      status: 'success',
      resultImageUrl: 'data:image/jpeg;base64,eA==',
      message: 'ok',
    });
    const provider: AiImageProvider = {
      name: 'fal',
      model: 'fal-ai/fashn/tryon/v1.6',
      generateTryOnImage: generate,
    };
    const catalogWithStore: TryOnGarmentCatalog = {
      findActiveById: vi.fn().mockResolvedValue({
        id: 'dca893d8-5f60-4c56-9251-b4ed60be8f84',
        storeId: '625cc580-19b3-442a-9470-a2f45cbbf038',
        imageUrl: 'https://example.com/garment.jpg',
        category: 'campera',
      }),
    };
    const persistence = {
      tryOnRequestRepository: {
        create: vi.fn().mockRejectedValue(new Error('database-down')),
      },
      analyticsEventRepository: {},
    } as unknown as TryOnPersistence;
    const useCase = new GenerateTryOnUseCase(provider, catalogWithStore, persistence);

    const result = await useCase.execute({ ...request, garmentId: 'unused-by-fake' });

    expect(result.status).toBe('success');
    expect(generate).toHaveBeenCalledOnce();
  });
});
