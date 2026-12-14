import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

/** Image types and size the browser may upload. */
export const IMAGE_FORMATS = 'jpg,jpeg,png,webp';
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** What an image is for: decides its folder and how large it is stored. */
const KINDS = {
  profile: { folder: 'msa/profiles', transformation: 'c_limit,w_800,h_800' },
  event: { folder: 'msa/events', transformation: 'c_limit,w_1600,h_1600' },
  post: { folder: 'msa/posts', transformation: 'c_limit,w_1600,h_1600' },
} as const;
export type ImageKind = keyof typeof KINDS;

/**
 * Signed direct uploads to Cloudinary. The browser sends the file straight to Cloudinary
 * with a signature from here, so images never pass through our server and the API secret
 * never reaches the browser. Each signature allows one upload to a public id that starts
 * with `<folder>/u<userId>-`, as an image in an allowed format, resized to the kind's limit.
 */
@Injectable()
export class ImageUploadService {
  constructor(private readonly config: ConfigService) {}

  private credentials() {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET');
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException('Image upload is not set up yet. Try again later.');
    }
    return { cloudName, apiKey, apiSecret };
  }

  /** Everything the browser needs to POST the file to Cloudinary. */
  sign(kind: ImageKind, userId: number) {
    const { cloudName, apiKey, apiSecret } = this.credentials();
    const params = {
      timestamp: Math.round(Date.now() / 1000),
      public_id: `${KINDS[kind].folder}/u${userId}-${Date.now()}`,
      allowed_formats: IMAGE_FORMATS,
      transformation: KINDS[kind].transformation,
    };
    const signature = cloudinary.utils.api_sign_request(params, apiSecret);
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      apiKey,
      signature,
      maxBytes: IMAGE_MAX_BYTES,
      params,
    };
  }

  /**
   * Only accept image URLs from our Cloudinary account in the kind's folder. With `userId`,
   * the image must also have been uploaded by that user (profile photos).
   */
  assertOwnUrl(kind: ImageKind, url: string, field: string, userId?: number) {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
    const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
    const marker = `/${KINDS[kind].folder}/u${userId ?? ''}`;
    if (!cloudName || !url.startsWith(prefix) || !url.includes(marker)) {
      throw new BadRequestException([`${field}: Upload the image through the form`]);
    }
  }
}
