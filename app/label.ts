export function labelNumbers(text: string) {
  const lines = text.toLowerCase().replace(/,/g, ".").split(/\n/);
  function find(pattern: RegExp) {
    for (const s of lines) {
      const m = s.match(pattern);
      if (m) return Number(m[1]);
    }
    return undefined;
  }
  return {
    kcal:
      find(
        /(?:energi(?:\s+total)?|kalori|calories|energy)\D{0,9}(\d+(?:\.\d+)?)(?![\d.]*\s*kj)/,
      ) ?? find(/(\d+(?:\.\d+)?)\s*(?:kcal|kkal)/),
    grams: find(/(?:takaran saji|serving size)\D{0,8}(\d+(?:\.\d+)?)\s*g/),
    p: find(/protein\D{0,8}(\d+(?:\.\d+)?)\s*g/),
    c: find(
      /(?:karbohidrat(?: total)?|(?:total )?carbohydrate[s]?)\D{0,8}(\d+(?:\.\d+)?)\s*g/,
    ),
    f: find(
      /(?:lemak total|total fat|^\s*fat|^\s*lemak)\D{0,4}(\d+(?:\.\d+)?)\s*g/,
    ),
  };
}
export async function readLabel(canvas: HTMLCanvasElement) {
  const { createWorker, OEM } = await import("tesseract.js");
  const path = location.origin + "/ocr/";
  const worker = await createWorker(["ind", "eng"], OEM.LSTM_ONLY, {
    langPath: path.slice(0, -1),
    workerPath: path + "worker.min.js",
    corePath: path + "tesseract-core-lstm.wasm.js",
    workerBlobURL: false,
  });
  try {
    const {
      data: { text },
    } = await worker.recognize(canvas);
    return { text, ...labelNumbers(text) };
  } finally {
    await worker.terminate();
  }
}
