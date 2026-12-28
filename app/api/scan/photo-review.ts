import {
  cleanReviewInfo,
  perceptionPrompt,
  estimationPrompt,
} from "../../meal-review";
import { complete } from "./providers";
import { geminiComplete } from "./gemini";

type PhotoInput = {
  image?: string;
  contextImage?: string;
  text: string;
  prompt: string;
  multi: boolean;
  stage: "perception" | "estimation";
};
async function photoComplete(
  input: PhotoInput,
  signal: AbortSignal,
  useGemini: boolean,
) {
  const budget = AbortSignal.any([
    signal,
    AbortSignal.timeout(input.stage === "perception" ? 30000 : 18000),
  ]);
  if (useGemini && process.env.GEMINI_API_KEY?.trim()) {
    const result = await geminiComplete(
      input,
      AbortSignal.any([
        budget,
        AbortSignal.timeout(input.stage === "perception" ? 14000 : 7000),
      ]),
    );
    if (!("status" in result) || result.status === 403 || budget.aborted)
      return result;
  }
  return complete(input, budget);
}

export async function reviewPhoto(
  image: string,
  contextImage: string | undefined,
  text: string,
  signal: AbortSignal,
) {
  const perception = await photoComplete(
    {
      image,
      contextImage,
      text,
      multi: true,
      stage: "perception",
      prompt: perceptionPrompt,
    },
    AbortSignal.any([signal, AbortSignal.timeout(31000)]),
    true,
  );
  if ("status" in perception) return perception;
  const info = cleanReviewInfo(perception.parsed);
  if (!info.visible.length && !info.uncertain.length)
    return { status: 422 } as const;
  const estimation = await photoComplete(
    {
      text: JSON.stringify({ perception: info, userDescription: text }),
      multi: true,
      stage: "estimation",
      prompt: estimationPrompt,
    },
    AbortSignal.any([signal, AbortSignal.timeout(19000)]),
    perception.provider === "Gemini",
  );
  if ("status" in estimation) return estimation;
  const foods = Array.isArray(estimation.parsed.foods)
    ? estimation.parsed.foods
    : [];
  const total = foods.reduce(
    (sum, f) =>
      sum +
      (typeof f?.kcal === "number" && Number.isFinite(f.kcal)
        ? Math.max(0, f.kcal)
        : 0),
    0,
  );
  const estimatedReview = cleanReviewInfo(estimation.parsed.review);
  const range =
    estimatedReview.range && total > 0
      ? {
          low: Math.min(estimatedReview.range.low, total),
          mid: total,
          high: Math.max(estimatedReview.range.high, total),
        }
      : {
          low: Math.round(total * 0.75),
          mid: total,
          high: Math.round(total * 1.3),
        };
  return {
    parsed: {
      ...estimation.parsed,
      review: cleanReviewInfo({
        ...info,
        ...((estimation.parsed.review as Record<string, unknown>) || {}),
        container: info.container,
        fill: info.fill,
        visible: info.visible,
        oil: info.oil,
        range,
        assumptions: [
          ...info.assumptions,
          ...estimatedReview.assumptions,
        ].slice(0, 8),
        uncertain: info.uncertain.length
          ? info.uncertain
          : info.fill === "penuh"
            ? ["Isi di bawah topping belum dapat dipastikan"]
            : [],
      }),
    },
    provider: perception.provider,
  };
}
