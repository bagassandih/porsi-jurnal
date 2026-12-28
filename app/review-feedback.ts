import type { Food } from "./data";

// Opt-in local feedback only. No image bytes or journal data leave the device.
const key = "porsi-review-feedback-v1";
export type Feedback = {
  version: 1;
  date: string;
  imageHash?: string;
  estimated: Pick<Food, "name" | "grams" | "kcal" | "p" | "c" | "f">[];
  edited: Pick<Food, "name" | "grams" | "kcal" | "p" | "c" | "f">[];
  reason: string;
};
const compact = (foods: Food[]) =>
  foods.map(({ name, grams, kcal, p, c, f }) => ({
    name,
    grams,
    kcal,
    p,
    c,
    f,
  }));
export async function recordFeedback(
  image: string,
  before: Food[],
  after: Food[],
  reason: string,
) {
  try {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(image),
    );
    const imageHash = Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    const entry: Feedback = {
      version: 1,
      date: new Date().toISOString(),
      imageHash,
      estimated: compact(before),
      edited: compact(after),
      reason: reason.slice(0, 160),
    };
    const list: Feedback[] = JSON.parse(localStorage.getItem(key) || "[]");
    localStorage.setItem(key, JSON.stringify([...list, entry].slice(-20)));
  } catch {
    /* Feedback is optional and must never block saving a meal. */
  }
}
export function feedbackFile() {
  return localStorage.getItem(key) || "[]";
}
export function clearFeedback() {
  localStorage.removeItem(key);
}
