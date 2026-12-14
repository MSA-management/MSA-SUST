import { createHash } from 'node:crypto';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { ImageUploadService } from './image-upload.service.js';

const configWith = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const env = {
  CLOUDINARY_CLOUD_NAME: 'demo-cloud',
  CLOUDINARY_API_KEY: '1234',
  CLOUDINARY_API_SECRET: 'test-secret',
};

describe('ImageUploadService', () => {
  it('signs the sorted params with the secret (Cloudinary SHA-1 scheme)', () => {
    const service = new ImageUploadService(configWith(env));
    const result = service.sign('profile', 7);

    const p = result.params;
    const toSign =
      `allowed_formats=${p.allowed_formats}&public_id=${p.public_id}` +
      `&timestamp=${p.timestamp}&transformation=${p.transformation}`;
    const expected = createHash('sha1').update(toSign + 'test-secret').digest('hex');

    expect(result.signature).toBe(expected);
    expect(result.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    expect(p.public_id).toMatch(/^msa\/profiles\/u7-\d+$/);
    expect(JSON.stringify(result)).not.toContain('test-secret');
  });

  it('puts event covers in their own folder', () => {
    const service = new ImageUploadService(configWith(env));
    expect(service.sign('event', 3).params.public_id).toMatch(/^msa\/events\/u3-\d+$/);
  });

  it('answers 503 when Cloudinary is not configured', () => {
    const service = new ImageUploadService(configWith({}));
    expect(() => service.sign('profile', 7)).toThrow(ServiceUnavailableException);
  });

  it('accepts only this user’s profile photos from our Cloudinary account', () => {
    const service = new ImageUploadService(configWith(env));
    const own = 'https://res.cloudinary.com/demo-cloud/image/upload/v1/msa/profiles/u7-1700.jpg';
    expect(() => service.assertOwnUrl('profile', own, 'photoUrl', 7)).not.toThrow();

    const otherUser = own.replace('/u7-', '/u8-');
    const otherCloud = own.replace('demo-cloud', 'evil-cloud');
    const elsewhere = 'https://example.com/msa/profiles/u7-1700.jpg';
    const wrongFolder = own.replace('/profiles/', '/events/');
    for (const url of [otherUser, otherCloud, elsewhere, wrongFolder]) {
      expect(() => service.assertOwnUrl('profile', url, 'photoUrl', 7)).toThrow(BadRequestException);
    }
  });

  it('accepts any moderator’s event cover from the events folder', () => {
    const service = new ImageUploadService(configWith(env));
    const cover = 'https://res.cloudinary.com/demo-cloud/image/upload/v1/msa/events/u9-1700.jpg';
    expect(() => service.assertOwnUrl('event', cover, 'coverUrl')).not.toThrow();
    expect(() =>
      service.assertOwnUrl('event', cover.replace('/events/', '/profiles/'), 'coverUrl'),
    ).toThrow(BadRequestException);
  });
});
