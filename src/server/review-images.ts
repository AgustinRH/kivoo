import { mkdir, readFile, rename, rm, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { ApiError } from "@/server/http";

const ALLOWED = new Set(["jpeg", "png", "webp", "avif", "gif", "heif", "tiff"]);

export function uploadDir(): string {
  return process.env.UPLOAD_DIR?.trim() || path.join(process.cwd(), ".data", "uploads");
}

export function reviewImagePath(id: string): string {
  if (!/^[a-z0-9]{8,40}$/.test(id)) throw new ApiError(404, "No existe esa foto", "NOT_FOUND");
  const dir = path.resolve(/*turbopackIgnore: true*/ uploadDir());
  const file = path.resolve(dir, `${id}.webp`);
  if (!file.startsWith(`${dir}${path.sep}`)) throw new ApiError(404, "No existe esa foto", "NOT_FOUND");
  return file;
}

/** Gira según la cámara, reduce el lado largo a 1280 px y guarda WebP sin metadatos. */
export async function normalizeReviewImage(input: Buffer): Promise<Buffer> {
  if (input.length === 0) throw new ApiError(400, "La foto está vacía", "INVALID_IMAGE");
  let format: string | undefined;
  try {
    format = (await sharp(input, { failOn: "error", limitInputPixels: 20_000_000, animated: false }).metadata()).format;
  } catch {
    throw new ApiError(400, "Esa foto no se puede usar. Prueba con JPG, PNG o WebP.", "INVALID_IMAGE");
  }
  if (!format || !ALLOWED.has(format)) {
    throw new ApiError(400, "Usa una foto en JPG, PNG o WebP", "INVALID_IMAGE");
  }
  try {
    const encoded = await encode(input, 72);
    if (encoded.length <= 700_000) return encoded;
    return await encode(input, 48);
  } catch {
    throw new ApiError(400, "Esa foto no se puede usar. Prueba con otra.", "INVALID_IMAGE");
  }
}

async function encode(input: Buffer, quality: number): Promise<Buffer> {
  return sharp(input, { failOn: "error", limitInputPixels: 20_000_000, animated: false })
    .rotate()
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .webp({ quality, effort: 4, smartSubsample: true })
    .toBuffer();
}

export async function writeReviewImage(id: string, bytes: Buffer): Promise<void> {
  const target = reviewImagePath(id);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.tmp`;
  await writeFile(temporary, bytes);
  await rename(temporary, target);
}

export async function readReviewImage(id: string): Promise<Buffer | null> {
  try {
    return await readFile(reviewImagePath(id));
  } catch {
    return null;
  }
}

export async function removeReviewImage(id: string): Promise<void> {
  try {
    await rm(reviewImagePath(id), { force: true });
  } catch {
    return;
  }
}
