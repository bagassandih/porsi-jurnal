// Optional maintainer task when changing foods.txt. Uses the same pinned
// CLIP revision as the server. Only the resulting text vectors ship.
import { AutoTokenizer, env } from "@huggingface/transformers";
import ort from "onnxruntime-node";
import fs from "node:fs";
const dir = process.argv[2];
env.allowRemoteModels = false;
env.localModelPath = dir;
const tok = await AutoTokenizer.from_pretrained("clip");
const model = await ort.InferenceSession.create(
  dir + "/clip/onnx/text_model_quantized.onnx",
);
const rows = fs
  .readFileSync("scripts/foods.txt", "utf8")
  .split("\n")
  .filter((s) => s && !s.startsWith("#"))
  .map((s) => s.split("|"));
const result = [];
for (const [name, desc, group] of rows) {
  const prompts = [
    "a photo of ",
    "a close up photo of ",
    ...(name === "-" ? [] : ["a plate of food with "]),
  ].map((x) => x + desc + ".");
  const { input_ids: ids } = tok(prompts, { padding: true });
  const { text_embeds: output } = await model.run({
    input_ids: new ort.Tensor("int64", ids.data, ids.dims),
  });
  const v = new Float32Array(512);
  for (let i = 0; i < prompts.length; i++) {
    const embed = output.data.slice(i * 512, (i + 1) * 512);
    const norm = Math.hypot(...embed);
    for (let j = 0; j < v.length; j++) v[j] += embed[j] / norm;
  }
  const scale = 127 / Math.max(...v.map(Math.abs));
  result.push([
    name,
    group,
    Buffer.from(
      Int8Array.from(v, (n) => Math.round(n * scale)).buffer,
    ).toString("base64"),
  ]);
}
fs.writeFileSync("models/foods.json", JSON.stringify(result, null, 1) + "\n");
