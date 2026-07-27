import { describe, expect, it } from 'vitest';
import { TemporaryImageStorage } from './TemporaryImageStorage.js';

describe('TemporaryImageStorage', () => {
  const storage = new TemporaryImageStorage();

  it('acepta una firma JPEG coherente con el MIME', () => {
    expect(() =>
      storage.assertValidImage({
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
        mimeType: 'image/jpeg',
        sizeBytes: 4,
      }),
    ).not.toThrow();
  });

  it('rechaza contenido arbitrario disfrazado de imagen', () => {
    expect(() =>
      storage.assertValidImage({
        buffer: Buffer.from('not-an-image'),
        mimeType: 'image/jpeg',
        sizeBytes: 12,
      }),
    ).toThrow('invalid-image-signature');
  });
});
