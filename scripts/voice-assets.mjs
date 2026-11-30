import { mkdir, readdir, copyFile, rm } from "node:fs/promises";
const dest = "public/voice-assets";
await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });
for (const [dir, select] of [
  [
    "node_modules/@ricky0123/vad-web/dist",
    (n) =>
      [
        "silero_vad_v5.onnx",
        "vad.worklet.bundle.min.js",
        "bundle.min.js",
        "bundle.min.js.LICENSE.txt",
      ].includes(n),
  ],
  [
    "node_modules/onnxruntime-web/dist",
    (n) =>
      [
        "ort-wasm-simd-threaded.wasm",
        "ort-wasm-simd-threaded.mjs",
        "ort.wasm.min.js",
      ].includes(n),
  ],
])
  for (const n of await readdir(dir))
    if (select(n)) await copyFile(`${dir}/${n}`, `${dest}/${n}`);
console.log("Self-hosted voice activity detection assets ready.");
