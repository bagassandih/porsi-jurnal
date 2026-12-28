const openRouter = {
  name: "OpenRouter",
  url: "https://openrouter.ai/api/v1/chat/completions",
  model: "google/gemma-4-26b-a4b-it:free",
} as const;
const nim = {
  name: "NVIDIA NIM",
  url: "https://integrate.api.nvidia.com/v1/chat/completions",
  model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
} as const;
const omni = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
const lightning = "nvidia/nemotron-3.5-lightning-30b-a3b";

export function providers(photo = false) {
  const primary = process.env.OPENROUTER_API_KEY?.trim();
  const backup = process.env.NVIDIA_API_KEY?.trim();
  return [
    ...(primary
      ? [
          {
            ...openRouter,
            key: primary,
            model:
              process.env.OPENROUTER_MODEL?.trim() ||
              (photo ? "openrouter/free" : openRouter.model),
          },
        ]
      : []),
    ...(backup
      ? [
          {
            ...nim,
            key: backup,
            model: process.env.NVIDIA_MODEL?.trim() || nim.model,
          },
        ]
      : []),
  ];
}

type Input = {
  stage?: "perception" | "estimation";
  retryPhoto?: boolean;
  prompt: string;
  text: string;
  image?: string;
  contextImage?: string;
  multi: boolean;
};
type Completion =
  { parsed: Record<string, unknown>; provider: string } | { status: number };

// Retain only a timestamp on a warm instance, never a request, key or reply.
let retryAfter = 0;
// Only log fixed categories. Provider messages can contain journal data or keys.
function fallbackReason(status: number, message: unknown) {
  const detail = typeof message === "string" ? message : "";
  if (status === 404 && /privacy|data policy|data collection/i.test(detail))
    return "privacy";
  if (status === 429 && /upstream|temporarily rate.limited/i.test(detail))
    return "upstream-limit";
  if (status === 429 && /daily|per.day|day limit/i.test(detail))
    return "daily-limit";
  return Number.isInteger(status) && status <= 599 ? status : "provider-error";
}

function cooldown(res: Response, status: number) {
  const value = res.headers.get("Retry-After");
  const wait = value
    ? /^\d+$/.test(value)
      ? +value * 1000
      : Date.parse(value) - Date.now()
    : NaN;
  const delay = Number.isFinite(wait)
    ? wait
    : status === 402
      ? 60000
      : status === 429
        ? 15000
        : 0;
  if (delay > 0) retryAfter = Date.now() + Math.min(delay, 300000);
}

export async function complete(
  { prompt, text, image, contextImage, multi, retryPhoto, stage }: Input,
  signal: AbortSignal,
): Promise<Completion> {
  const list = providers(!!image);
  // A deliberate retry can target a free vision endpoint directly.
  // Never allow client-supplied model IDs or change an explicit override.
  if (
    image &&
    retryPhoto &&
    list[0]?.name === openRouter.name &&
    !process.env.OPENROUTER_MODEL?.trim()
  )
    list[0].model = "particle-ai/particle-1:free";
  if (list.length > 1 && Date.now() < retryAfter) list.shift();
  // Keep photos on vision models, even during a Super VL outage.
  const backup = list.at(-1);
  if (backup?.name === nim.name && !process.env.NVIDIA_MODEL?.trim()) {
    if (image) list.push({ ...backup, model: omni });
    else list.splice(list.length - 1, 0, { ...backup, model: lightning });
  }
  const messages = [
    { role: "system", content: prompt },
    {
      role: "user",
      content: image
        ? [
            {
              type: "text",
              text: text
                ? "Estimate this meal. User description: " + text
                : "Estimate this meal.",
            },
            { type: "image_url", image_url: { url: image } },
            ...(contextImage
              ? [
                  {
                    type: "text",
                    text: "Menu or order screenshot for context only.",
                  },
                  { type: "image_url", image_url: { url: contextImage } },
                ]
              : []),
          ]
        : text,
    },
  ];
  // Keep the entire chain below the client's 55s timeout, including body reads.
  // Leave room to classify the photo on this server during an outage.
  const gallery = image && multi;
  const budget = AbortSignal.timeout(
    stage === "perception"
      ? 30000
      : stage === "estimation"
        ? 18000
        : gallery
          ? 12000
          : 47000,
  );
  for (const [index, provider] of list.entries()) {
    const router = provider.name === openRouter.name;
    const canSwitch = index + 1 < list.length;
    if (signal.aborted || budget.aborted) return { status: 504 };
    const timeout = AbortSignal.timeout(
      stage === "perception"
        ? index === 0 && canSwitch
          ? 16000
          : canSwitch
            ? 8000
            : 10000
        : stage === "estimation"
          ? canSwitch
            ? 7000
            : 12000
          : gallery
            ? 6000
            : canSwitch
              ? 15000
              : 45000,
    );
    let received = false;
    try {
      const res = await fetch(provider.url, {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + provider.key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: provider.model,
          stream: false,
          max_tokens: multi ? 3500 : 2048,
          temperature: 0.1,
          ...(router
            ? {
                response_format: { type: "json_object" },
                reasoning: { enabled: false },
              }
            : provider.model === nim.model || provider.model === lightning
              ? { chat_template_kwargs: { enable_thinking: false } }
              : provider.model === omni
                ? { reasoning_budget: 128 }
                : {}),
          messages,
        }),
        signal: AbortSignal.any([signal, budget, timeout]),
      });
      received = true;
      // OpenRouter can include an error in a successful HTTP envelope.
      const body = await res.json().catch(() => null);
      const choice = body?.choices?.[0];
      if (
        choice?.finish_reason === "content_filter" ||
        choice?.message?.refusal ||
        body?.error?.metadata?.reasons
      )
        return { status: 403 };
      const error = body?.error || choice?.error;
      const status = !res.ok
        ? res.status
        : error
          ? Number(error.code) || 502
          : 0;
      if (status) {
        if (
          canSwitch &&
          (status === 404 ||
            status === 408 ||
            status >= 500 ||
            (router && (status === 402 || status === 429)))
        ) {
          console.warn(
            router
              ? "OpenRouter fallback"
              : image
                ? "NIM Super VL fallback"
                : "NIM Lightning fallback",
            fallbackReason(status, error?.message),
          );
          if (router) cooldown(res, status);
          continue;
        }
        if (image)
          console.warn(
            "Image analysis failed",
            fallbackReason(status, error?.message),
          );
        return { status };
      }
      const raw = choice?.message?.content;
      if (typeof raw !== "string") throw new Error("Empty response");
      const content = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
      const parsed = JSON.parse(
        content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1),
      );
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw new Error("Invalid response");
      return { parsed, provider: provider.name };
    } catch {
      if (signal.aborted) return { status: 504 };
      const timedOut = timeout.aborted || budget.aborted;
      console.warn(
        router
          ? "OpenRouter request failed"
          : provider.model === lightning
            ? "NIM Lightning request failed"
            : "NIM request failed",
        timedOut ? "timeout" : received ? "invalid-response" : "network",
      );
      if (budget.aborted || !canSwitch) return { status: timedOut ? 504 : 502 };
    }
  }
  return { status: 503 };
}
