import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { join } from "node:path";
import { plausible, selectPortions, type Match } from "./portion";
import foods from "../../../models/foods.json";

const labels = foods.map(([name, group, b64]) => {
  const weights = new Int8Array(Buffer.from(b64, "base64"));
  return { name, group, weights, norm: Math.hypot(...weights) };
});
let model: Promise<ort.InferenceSession> | undefined;

export async function analyze(jpeg: Buffer, signal?: AbortSignal) {
  const image = sharp(jpeg, { limitInputPixels: 4096 * 4096, failOn: "error" });
  const meta = await image.metadata();
  if (meta.format !== "jpeg" || Math.min(meta.width, meta.height) < 32)
    return [];
  model ??= ort.InferenceSession.create(
    join(process.cwd(), "models", "vision.onnx"),
    { intraOpNumThreads: 2, interOpNumThreads: 1 },
  ).catch((e) => {
    model = undefined;
    throw e;
  });
  const session = await model;
  const side = 224,
    n = side * side;
  const full = await image
    .resize(448, 448, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer();
  const boxes = [
    [0, 0, 448],
    ...[0, 99, 199, 298].flatMap((x) =>
      [0, 99, 199, 298].map((y) => [x, y, 150]),
    ),
  ];
  const ranked: Match[][] = [];
  const mean = [0.48145466, 0.4578275, 0.40821073],
    std = [0.26862954, 0.26130258, 0.27577711];
  for (const [left, top, size] of boxes) {
    if (signal?.aborted) return [];
    const bytes = await sharp(full, {
      raw: { width: 448, height: 448, channels: 3 },
    })
      .extract({ left, top, width: size, height: size })
      .resize(side, side)
      .raw()
      .toBuffer();
    const pixels = new Float32Array(n * 3);
    for (let c = 0; c < 3; c++)
      for (let i = 0; i < n; i++)
        pixels[n * c + i] = (bytes[i * 3 + c] / 255 - mean[c]) / std[c];
    const result = await session.run({
      pixel_values: new ort.Tensor("float32", pixels, [1, 3, side, side]),
    });
    const output = result.image_embeds.data as Float32Array;
    const len = Math.hypot(...output);
    const row = labels
      .map(({ name, group, weights, norm }) => {
        let score = 0;
        for (let i = 0; i < 512; i++) score += weights[i] * output[i];
        return { name, group, score: score / (len * norm) };
      })
      .sort((a, b) => b.score - a.score);
    ranked.push(row);
    if (
      !plausible(ranked[0]) ||
      ranked[0][0].group !== "meal" ||
      !ranked[0][0].name.startsWith("Nasi ")
    )
      break;
  }
  return ranked;
}

export async function classify(image: string, signal: AbortSignal) {
  const jpeg = Buffer.from(image.slice(image.indexOf(",") + 1), "base64");
  return selectPortions(await analyze(jpeg, signal));
}
