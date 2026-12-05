import { mkdirSync } from "fs";
import { stat, unlink } from "fs/promises";
import path from "path";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// "uploads" in the project root unless UPLOADS_DIR is set (Docker sets it to
// /app/uploads). Created once at module load; mkdirSync with recursive is
// idempotent, so a folder that already exists is left alone.
export const UPLOADS_DIR: string = (() => {
  const dir = path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR ?? "uploads");
  mkdirSync(dir, { recursive: true });
  return dir;
})();

// Only names this app generates are valid: a uuid plus .jpg, .png or .webp.
// Anything else — "../package.json", absolute paths, empty strings — is
// rejected before it ever touches the filesystem.
const PHOTO_NAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export function isValidPhotoFileName(name: unknown): name is string {
  return typeof name === "string" && PHOTO_NAME_PATTERN.test(name);
}

export function photoPath(fileName: string): string {
  return path.join(UPLOADS_DIR, fileName);
}

// Removes the file and ignores "file not found" (ENOENT); other errors are
// logged but never thrown — a stale file must not fail an API response.
export async function deleteUpload(fileName: string): Promise<void> {
  try {
    await unlink(photoPath(fileName));
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      console.error(`Failed to delete upload ${fileName}:`, error);
    }
  }
}

export type PhotoExtension = "jpg" | "png" | "webp";

// Reads the file signature (magic bytes) from the start of the buffer, not
// the client's MIME type or the original file name.
export function detectPhotoExtension(bytes: Uint8Array): PhotoExtension | null {
  const startsWith = (signature: number[]): boolean =>
    signature.every((byte, i) => bytes[i] === byte);

  // JPEG: FF D8 FF
  if (startsWith([0xff, 0xd8, 0xff])) return "jpg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "png";
  }
  // WebP: "RIFF" + 4 size bytes + "WEBP"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "webp";
  }
  return null;
}

export const PHOTO_CONTENT_TYPES: Record<PhotoExtension, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function photoContentType(fileName: string): string {
  const extension = fileName.slice(fileName.lastIndexOf(".") + 1);
  return PHOTO_CONTENT_TYPES[extension as PhotoExtension];
}

// Item input validation for photoFileName: the field must be absent
// (undefined = no change), null (clears the photo), or the strict name of a
// file that actually exists in UPLOADS_DIR.
export const PHOTO_NOT_FOUND_MESSAGE = "Photo not found. Upload it again.";

export type PhotoFileNameValidation =
  | { ok: true; value?: string | null }
  | { ok: false };

export async function validatePhotoFileNameInput(
  raw: unknown,
): Promise<PhotoFileNameValidation> {
  if (raw === undefined) return { ok: true };
  if (raw === null) return { ok: true, value: null };
  if (!isValidPhotoFileName(raw)) return { ok: false };
  try {
    await stat(photoPath(raw));
  } catch {
    return { ok: false };
  }
  return { ok: true, value: raw };
}
