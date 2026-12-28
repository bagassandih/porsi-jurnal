import "./helpers/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanReviewInfo,
  checkCookedNoodles,
  perceptionPrompt,
  estimationPrompt,
} from "../app/meal-review";
import { reviewPhoto } from "../app/api/scan/photo-review";
import { geminiComplete } from "../app/api/scan/gemini";

// Synthetic contract cases. These do not measure visual recognition accuracy.
for (const container of ["styrofoam", "mangkuk", "mika", "gelas"])
  for (const fill of ["sedikit", "sedang", "penuh"])
    for (const oil of ["terlihat", "tidak diketahui"]) {
      test(`Review preserves ${container}, ${fill}, ${oil} and uncertainty`, () => {
        const r = cleanReviewInfo({
          container,
          fill,
          oil,
          visible: ["nasi"],
          uncertain: ["lapisan bawah"],
          range: { low: 400, mid: 500, high: 700 },
        });
        assert.equal(r.container, container);
        assert.equal(r.fill, fill);
        assert.equal(r.oil, oil);
        assert.deepEqual(r.uncertain, ["lapisan bawah"]);
        assert.equal(r.range?.mid, 500);
      });
    }
test("Invalid model metadata is discarded", () => {
  const r = cleanReviewInfo({
    container: "unknown",
    fill: 42,
    oil: "certain",
    range: { low: 800, mid: 1, high: -1 },
    visible: [null, 5, " rice "],
  });
  assert.equal(r.container, "lainnya");
  assert.equal(r.fill, "tidak diketahui");
  assert.equal(r.range, undefined);
  assert.deepEqual(r.visible, ["rice"]);
});
test("Meal titles are retained and plain high-density noodles are flagged for review", () => {
  assert.equal(
    cleanReviewInfo({ mealName: "  Nasi\nOrak-Arik Ayam  " }).mealName,
    "Nasi Orak-Arik Ayam",
  );
  assert.deepEqual(
    checkCookedNoodles([
      { name: "Bihun putih", grams: 100, kcal: 360 },
      { name: "Bihun rebus", grams: 100, kcal: 110 },
      { name: "Bihun kering", grams: 100, kcal: 360 },
      { name: "Bihun goreng", grams: 100, kcal: 320 },
    ]),
    ["Bihun putih"],
  );
});
test("Photo review separates perception from nutrition and uses menu image as context", async (t) => {
  process.env.OPENROUTER_API_KEY = "test";
  delete process.env.NVIDIA_API_KEY;
  const calls: any[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      calls.push(body);
      const value =
        calls.length === 1
          ? {
              container: "styrofoam",
              fill: "penuh",
              visible: ["nasi", "ayam"],
              uncertain: ["lapisan bawah"],
              oil: "mungkin",
            }
          : {
              foods: [
                { name: "Nasi", grams: 200, kcal: 260, p: 4, c: 56, f: 1 },
              ],
              review: {
                assumptions: ["Minyak termasuk"],
                range: { low: 200, mid: 260, high: 350 },
              },
            };
      return Response.json({
        choices: [{ message: { content: JSON.stringify(value) } }],
      });
    },
  );
  const result = await reviewPhoto(
    "photo",
    "menu",
    "nasi ayam",
    new AbortController().signal,
  );
  assert.ok("parsed" in result);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].messages[0].content, perceptionPrompt);
  assert.equal(
    calls[0].messages[1].content.filter((x) => x.type === "image_url").length,
    2,
  );
  assert.equal(calls[1].messages[0].content, estimationPrompt);
  assert.equal(typeof calls[1].messages[1].content, "string");
  const review = result.parsed.review as any;
  assert.equal(review.range.mid, 260);
  assert.deepEqual(review.uncertain, ["lapisan bawah"]);
});

test("Gemini photo review sends inline images and completes both stages", async (t) => {
  const prior = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  t.after(() => {
    if (prior === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prior;
  });
  const calls: any[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.match(url, /generativelanguage.googleapis.com/);
    const body = JSON.parse(String(init.body));
    calls.push(body);
    const value =
      calls.length === 1
        ? {
            container: "mika",
            fill: "penuh",
            visible: ["nasi"],
            uncertain: [],
            oil: "mungkin",
          }
        : {
            foods: [{ name: "Nasi", grams: 100, kcal: 130, p: 2, c: 28, f: 1 }],
            review: { range: { low: 100, mid: 130, high: 160 } },
          };
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }],
    });
  });
  const result = await reviewPhoto(
    "data:image/jpeg;base64,PHOTO",
    "data:image/jpeg;base64,MENU",
    "",
    new AbortController().signal,
  );
  assert.ok("parsed" in result);
  assert.equal(result.provider, "Gemini");
  assert.equal(calls.length, 2);
  assert.deepEqual(
    calls[0].contents[0].parts
      .filter((p: any) => p.inlineData)
      .map((p: any) => p.inlineData.data),
    ["PHOTO", "MENU"],
  );
  assert.equal(
    calls[1].contents[0].parts.filter((p: any) => p.inlineData).length,
    0,
  );
  assert.equal(calls[0].generationConfig.responseMimeType, "application/json");
});

test("Gemini returns a failure for an unavailable model", async (t) => {
  const prior = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  t.after(() => {
    if (prior === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prior;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 404 }),
  );
  assert.deepEqual(
    await geminiComplete(
      { prompt: "test", text: "" },
      new AbortController().signal,
    ),
    { status: 503 },
  );
});
