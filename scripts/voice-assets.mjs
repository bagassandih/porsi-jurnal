import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Stage the browser runtime and pinned multilingual Whisper Base weights on
// our own origin so the recorder never needs cross-site access in Brave.
const root = "public/voice-v1";
await mkdir(root + "/base/onnx", { recursive: true });
const lib = "node_modules/@huggingface/transformers";
for (const file of [
  "transformers.min.js",
  "ort-wasm-simd-threaded.jsep.mjs",
  "ort-wasm-simd-threaded.jsep.wasm",
]) {
  await copyFile(lib + "/dist/" + file, root + "/" + file);
}
await copyFile(lib + "/LICENSE", root + "/transformers-license.txt");
const revision = "27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c";
const files = {
  "preprocessor_config.json":
    "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d",
  "config.json":
    "f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b",
  "generation_config.json":
    "61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0",
  "tokenizer_config.json":
    "2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573",
  "tokenizer.json":
    "27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566",
  "onnx/encoder_model_quantized.onnx":
    "5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46",
  "onnx/decoder_model_merged_quantized.onnx":
    "fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b",
};
const digest = (data) => createHash("sha256").update(data).digest("hex");
await Promise.all(
  Object.entries(files).map(async ([file, expected]) => {
    const path = root + "/base/" + file;
    const local = await readFile(path).catch(() => null);
    if (local && digest(local) === expected) return;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(
          "https://huggingface.co/onnx-community/whisper-base/resolve/" +
            revision +
            "/" +
            file,
          { signal: AbortSignal.timeout(90000) },
        );
        if (!res.ok) throw Error(file + " HTTP " + res.status);
        const data = Buffer.from(await res.arrayBuffer());
        if (digest(data) !== expected)
          throw Error("Invalid model file " + file);
        await writeFile(path, data);
        return;
      } catch (error) {
        if (attempt === 2) throw error;
      }
    }
  }),
);
