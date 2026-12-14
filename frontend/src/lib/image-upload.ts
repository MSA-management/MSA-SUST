import { api, ApiError } from "./api";

type Signature = {
  uploadUrl: string;
  apiKey: string;
  signature: string;
  maxBytes: number;
  params: Record<string, string | number>;
};

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Where to get a one-time upload signature, per kind of image. */
const SIGNATURE_PATH = {
  profile: "/profile/photo-signature",
  event: "/events/cover-signature",
  post: "/posts/image-signature",
} as const;

/**
 * Uploads an image straight from the browser to Cloudinary, using a one-time signature
 * from our backend. Returns the image URL to save (profile photo or event cover).
 */
export async function uploadImage(kind: keyof typeof SIGNATURE_PATH, file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new ApiError(400, "Use a JPG, PNG or WebP image.");
  }

  const sig = await api<Signature>(SIGNATURE_PATH[kind], "POST");
  if (file.size > sig.maxBytes) {
    throw new ApiError(
      400,
      `The image must be under ${Math.round(sig.maxBytes / 1024 / 1024)} MB.`,
    );
  }

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("signature", sig.signature);
  for (const [key, value] of Object.entries(sig.params)) form.append(key, String(value));

  let res: Response;
  try {
    res = await fetch(sig.uploadUrl, { method: "POST", body: form });
  } catch {
    throw new ApiError(0, "Upload failed. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => null)) as {
    secure_url?: string;
    error?: { message?: string };
  } | null;
  if (!res.ok || !data?.secure_url) {
    throw new ApiError(res.status, data?.error?.message ?? "Upload failed. Try another image.");
  }
  return data.secure_url;
}
