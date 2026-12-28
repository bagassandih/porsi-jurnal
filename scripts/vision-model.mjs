import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
const filename = "models/vision.onnx";
const revision = "6b7c523703ae26e39be4b03774966f8571c7f523";
const url =
  "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/" +
  revision +
  "/onnx/vision_model_quantized.onnx";
function valid(data) {
  return (
    data &&
    createHash("sha256").update(data).digest("hex") ===
      "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299"
  );
}
if (!valid(await readFile(filename).catch(() => null))) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(150000) });
      if (!res.ok) throw Error("CLIP HTTP " + res.status);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!valid(bytes)) throw Error("Invalid CLIP weights");
      await writeFile(filename, bytes);
      break;
    } catch (e) {
      if (attempt === 3) throw e;
    }
  }
}
