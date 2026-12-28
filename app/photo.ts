// Decode locally, including on phones without createImageBitmap support.
async function draw(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("decode"));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("decode");
    const ratio = Math.min(
      1,
      1200 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function photoCanvas(file: File) {
  if (
    !file.size ||
    (file.type &&
      !file.type.startsWith("image/") &&
      !/\.(heic|heif|jpe?g|png|webp|avif)$/i.test(file.name))
  )
    throw new Error("format");
  try {
    return await draw(file);
  } catch (err) {
    if (
      !/\.(heic|heif)$/i.test(file.name) &&
      !/^image\/hei[cf]/.test(file.type)
    )
      throw err;
    const { heicTo } = await import("heic-to/csp");
    return draw(await heicTo({ blob: file, type: "image/jpeg", quality: 0.9 }));
  }
}

// Bound the entire data URL, including Base64 expansion, for mobile uploads.
export function mealImage(canvas: HTMLCanvasElement) {
  for (const max of [1024, 800, 640, 480, 320]) {
    const scale = Math.min(1, max / Math.max(canvas.width, canvas.height));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(canvas.width * scale));
    out.height = Math.max(1, Math.round(canvas.height * scale));
    out.getContext("2d")!.drawImage(canvas, 0, 0, out.width, out.height);
    for (const quality of [0.83, 0.68]) {
      const url = out.toDataURL("image/jpeg", quality);
      if (url.startsWith("data:image/jpeg;base64,/9j/") && url.length <= 170000)
        return url;
    }
  }
  throw new Error("encode");
}
