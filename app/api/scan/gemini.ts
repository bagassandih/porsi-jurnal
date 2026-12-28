type GeminiInput = {
  prompt: string;
  text: string;
  image?: string;
  contextImage?: string;
};
export async function geminiComplete(input: GeminiInput, signal: AbortSignal) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { status: 503 } as const;
  const configured = process.env.GEMINI_MODEL?.trim();
  const model =
    configured && /^[a-zA-Z0-9.-]+$/.test(configured)
      ? configured
      : "gemini-3.5-flash-lite";
  const parts: object[] = [
    { text: input.text || "Analyze the physical meal photo." },
  ];
  for (const [image, context] of [
    [input.image, false],
    [input.contextImage, true],
  ] as const) {
    if (!image) continue;
    if (context)
      parts.push({
        text: "Menu screenshot for context only. Do not count it as another meal.",
      });
    parts.push({
      inlineData: { mimeType: "image/jpeg", data: image.split(",")[1] },
    });
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.prompt }] },
          contents: [{ role: "user", parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: 3000,
          },
        }),
        signal,
      },
    );
    if (!res.ok)
      return {
        status: [401, 403, 404].includes(res.status) ? 503 : res.status,
      } as const;
    const body = await res.json();
    const candidate = body?.candidates?.[0];
    if (
      body?.promptFeedback?.blockReason ||
      candidate?.finishReason === "SAFETY"
    )
      return { status: 403 } as const;
    const raw = candidate?.content?.parts
      ?.filter((p: any) => !p.thought && typeof p.text === "string")
      .map((p: any) => p.text)
      .join("");
    const parsed = JSON.parse(raw || "");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return { status: 502 } as const;
    return {
      parsed: parsed as Record<string, unknown>,
      provider: "Gemini",
    } as const;
  } catch {
    return { status: signal.aborted ? 504 : 502 } as const;
  }
}
