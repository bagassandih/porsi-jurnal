// One worker per recording. Terminating it discards the samples and the model.
import { env, pipeline } from "./voice-v1/transformers.min.js";
const root = new URL("./voice-v1/", self.location.href).href;
env.backends.onnx.wasm.wasmPaths = root;
env.backends.onnx.wasm.numThreads = 1;
env.allowLocalModels = false;
env.remoteHost = root;
env.remotePathTemplate = "{model}/";
self.onmessage = async ({ data }) => {
  try {
    const loaded = new Map();
    let last = 0;
    const listen = await pipeline("automatic-speech-recognition", "base", {
      dtype: "q8",
      device: "wasm",
      progress_callback: (event) => {
        if (event.status !== "progress") return;
        loaded.set(event.file, event.loaded);
        const mb = Math.floor(
          [...loaded.values()].reduce((a, b) => a + b, 0) / 1000000,
        );
        if (mb > last) {
          self.postMessage({ stage: "loading", mb });
          last = mb;
        }
      },
    });
    self.postMessage({ stage: "transcribing" });
    const result = await listen(data, {
      language: "indonesian",
      task: "transcribe",
      chunk_length_s: 25,
      stride_length_s: 3,
    });
    self.postMessage({ stage: "done", text: result.text.trim() });
  } catch {
    self.postMessage({ stage: "failed" });
  }
};
