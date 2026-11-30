import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { documents } from "../../data/fixtures";
import { digest, DomainError } from "./db";
export async function identifyUpload(file: File) {
  if (
    file.size > 5 * 1024 * 1024 ||
    !file.size ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw new DomainError(
      "validation_failed",
      "Choose a synthetic JPEG, PNG or WebP under 5 MB.",
    );
  let clean: Buffer;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const meta = await sharp(bytes, { limitInputPixels: 16000000 }).metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format || "")) throw Error();
    clean = await sharp(bytes, { limitInputPixels: 16000000 }).png().toBuffer();
  } catch {
    throw new DomainError(
      "validation_failed",
      "This image could not be read. Choose a provided synthetic sample.",
    );
  }
  const hash = digest(clean.toString("base64"));
  for (const key of Object.keys(documents)) {
    const filePath = resolve("public/fixtures", `${key}.png`);
    try {
      const reference = await sharp(await readFile(filePath))
        .png()
        .toBuffer();
      if (digest(reference.toString("base64")) === hash) return key;
    } catch {
      /* unavailable fixture is not arbitrary OCR */
    }
  }
  throw new DomainError(
    "needs_human_review",
    "Fixture mode recognises only the provided sample pixels. This upload was discarded; arbitrary-photo OCR is not implemented.",
  );
}
