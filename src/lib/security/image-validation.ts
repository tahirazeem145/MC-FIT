export type SupportedImageMimeType = "image/png" | "image/jpeg" | "image/webp";
export type SupportedImageExtension = "png" | "jpg" | "webp";

export type ImageValidationResult =
  | {
      ok: true;
      bytes: Uint8Array;
      mimeType: SupportedImageMimeType;
      extension: SupportedImageExtension;
    }
  | {
      ok: false;
      error: string;
    };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff] as const;
const WEBP_RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP_FORMAT_SIGNATURE = [0x57, 0x45, 0x42, 0x50] as const;

function matchesBytesAt(
  bytes: Uint8Array,
  offset: number,
  expected: readonly number[]
): boolean {
  if (bytes.length < offset + expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i += 1) {
    if (bytes[offset + i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

function detectImageType(
  bytes: Uint8Array
): { mimeType: SupportedImageMimeType; extension: SupportedImageExtension } | null {
  if (matchesBytesAt(bytes, 0, PNG_SIGNATURE)) {
    return { mimeType: "image/png", extension: "png" };
  }

  if (matchesBytesAt(bytes, 0, JPEG_SIGNATURE)) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  if (
    bytes.length >= 12 &&
    matchesBytesAt(bytes, 0, WEBP_RIFF_SIGNATURE) &&
    matchesBytesAt(bytes, 8, WEBP_FORMAT_SIGNATURE)
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

function formatMaxSizeLabel(maxBytes: number): string {
  const mb = maxBytes / (1024 * 1024);
  if (Number.isInteger(mb) && mb >= 1) {
    return `${mb} MB`;
  }
  return `${maxBytes} bytes`;
}

/**
 * Validates an uploaded image by inspecting its actual magic-byte signature
 * rather than trusting client-supplied MIME types or filenames.
 */
export async function validateUploadedImage(
  file: unknown,
  maxBytes: number
): Promise<ImageValidationResult> {
  if (!(file instanceof File)) {
    return { ok: false, error: "Invalid image file." };
  }

  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    return { ok: false, error: "Invalid upload size configuration." };
  }

  if (file.size <= 0) {
    return { ok: false, error: "Image file cannot be empty." };
  }

  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `Image file must be under ${formatMaxSizeLabel(maxBytes)}.`,
    };
  }

  let bytes: Uint8Array;
  try {
    const buffer = await file.arrayBuffer();
    bytes = new Uint8Array(buffer);
  } catch {
    return { ok: false, error: "Unable to read uploaded image." };
  }

  if (bytes.byteLength <= 0) {
    return { ok: false, error: "Image file cannot be empty." };
  }

  if (bytes.byteLength > maxBytes) {
    return {
      ok: false,
      error: `Image file must be under ${formatMaxSizeLabel(maxBytes)}.`,
    };
  }

  const detected = detectImageType(bytes);
  if (!detected) {
    return {
      ok: false,
      error: "Only valid PNG, JPG, and WebP images are allowed.",
    };
  }

  return {
    ok: true,
    bytes,
    mimeType: detected.mimeType,
    extension: detected.extension,
  };
}
