import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { documents } from "../../data/fixtures";
import { PDFDocument, PDFName } from "pdf-lib";
export async function prepareDocument(file: File) {
  if (!file.size || file.size > 5 * 1024 * 1024)
    throw new DomainError(
      "validation_failed",
      "फोटो या PDF पाँच एमबी से छोटा होना चाहिए।",
    );
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString() === "%PDF-") {
    try {
      const original = await PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      });
      if (
        original.isEncrypted ||
        original.getPageCount() > 5 ||
        !original.getPageCount()
      )
        throw Error();
      const clean = await PDFDocument.create();
      const pages = await clean.copyPages(original, original.getPageIndices());
      for (const page of pages) {
        page.node.delete(PDFName.of("Annots"));
        clean.addPage(page);
      }
      clean.catalog.delete(PDFName.of("Metadata"));
      clean.setTitle("");
      clean.setAuthor("");
      clean.setSubject("");
      clean.setKeywords([]);
      clean.setCreator("");
      clean.setProducer("");
      clean.setCreationDate(new Date(0));
      clean.setModificationDate(new Date(0));
      const data = await clean.save();
      return new File(
        [data as Uint8Array<ArrayBuffer>],
        "synthetic-document.pdf",
        { type: "application/pdf" },
      );
    } catch {
      throw new DomainError(
        "validation_failed",
        "PDF पढ़ नहीं पाया। बिना पासवर्ड वाला, पाँच पन्नों तक का PDF दें।",
      );
    }
  }
  try {
    const image = sharp(bytes, { limitInputPixels: 16000000 });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format || "")) throw Error();
    const clean = await image
      .rotate()
      .resize({
        width: 2200,
        height: 2200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 88 })
      .toBuffer();
    return new File([new Uint8Array(clean)], "synthetic-document.jpg", {
      type: "image/jpeg",
    });
  } catch {
    throw new DomainError(
      "validation_failed",
      "यह फोटो पढ़ नहीं पाया। JPEG, PNG, WebP या PDF चुनिए।",
    );
  }
}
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
