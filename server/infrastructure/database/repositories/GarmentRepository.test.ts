import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { GarmentRepository } from './GarmentRepository.js';

describe('GarmentRepository', () => {
  it('exige prenda y tienda activas al resolver una generación cobrable', async () => {
    const row = {
      id: '9362f874-b349-4181-851e-51c43e962fe9',
      store_id: 'f181ecdc-82ef-4093-832f-538b7abdad3b',
      name: 'Vestido',
      category: 'vestido',
      color: 'negro',
      description: null,
      image_path: 'store/vestido.jpg',
      is_active: true,
      sort_order: 1,
      stores: { is_active: true },
    };
    const maybeSingle = vi.fn().mockResolvedValue({ data: row, error: null });
    const query = {
      eq: vi.fn(),
      maybeSingle,
    };
    query.eq.mockReturnValue(query);
    const select = vi.fn().mockReturnValue(query);
    const client = {
      from: vi.fn().mockReturnValue({ select }),
    } as unknown as SupabaseClient;

    const result = await new GarmentRepository(client, 'garments')
      .findActiveWithActiveStoreById(row.id);

    expect(select).toHaveBeenCalledWith(expect.stringContaining('stores!inner(is_active)'));
    expect(query.eq).toHaveBeenCalledWith('is_active', true);
    expect(query.eq).toHaveBeenCalledWith('stores.is_active', true);
    expect(result?.id).toBe(row.id);
  });
});
