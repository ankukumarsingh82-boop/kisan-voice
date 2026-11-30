import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { documents } from "../data/fixtures";
const escape = (v: unknown) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
async function main() {
  await mkdir("public/fixtures", { recursive: true });
  for (const [key, d] of Object.entries(documents)) {
    const fields = Object.entries(d.fields)
      .map(
        ([k, v], i) =>
          `<text x="54" y="${190 + i * 42}" font-size="22" fill="#253d30">${escape(k.replaceAll("_", " "))}: ${escape(v)}</text>`,
      )
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="640"><rect width="900" height="640" fill="#f7f6ee"/><rect x="24" y="24" width="852" height="592" rx="18" fill="white" stroke="#ccd7cc" stroke-width="2"/><rect x="24" y="24" width="852" height="62" rx="18" fill="#175c38"/><text x="54" y="65" font-family="sans-serif" font-size="22" fill="white">SYNTHETIC SAMPLE · NOT AN OFFICIAL DOCUMENT</text><g font-family="sans-serif"><text x="54" y="135" font-size="26" font-weight="bold" fill="#175c38">${escape(d.type.replaceAll("_", " "))}</text>${fields}<text x="54" y="520" font-size="18" fill="#4f6053">${escape(d.note || "Fictional data for Kisan Voice demonstration only.")}</text><text x="54" y="565" font-size="16" fill="#4f6053">${key} · No real identity or bank details</text></g></svg>`;
    let image = sharp(Buffer.from(svg));
    if (d.blur) image = image.blur(18);
    await image.png().toFile(`public/fixtures/${key}.png`);
  }
  console.log(
    `Generated ${Object.keys(documents).length} visibly synthetic PNG samples.`,
  );
}
main();
