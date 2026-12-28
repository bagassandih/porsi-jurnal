// Display only. Keep routing metadata out of saved entries and Coach history.
export function aiSource(res: Response) {
  const name = res.headers.get("X-Porsi-Provider");
  if (res.ok && name === "Gemini")
    return res.headers.get("X-Porsi-Fallback") === "1"
      ? "Gemini · cadangan"
      : "Gemini";
  if (res.ok && name === "Contoh kotak") return "Contoh kotak · cek porsi";
  if (res.ok && name === "CLIP") return "CLIP · contoh porsi";
  if (!res.ok || (name !== "OpenRouter" && name !== "NVIDIA NIM")) return "";
  return res.headers.get("X-Porsi-Fallback") === "1"
    ? name + " · cadangan"
    : name;
}
