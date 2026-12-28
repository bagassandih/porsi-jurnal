import "./helpers/config";
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { cloud } from "../app/cloud";
import { aiSource } from "../app/ai-source";
import { GET, POST } from "../app/api/scan/route";

const owner = "demo@example.invalid";
const router = "https://openrouter.ai/api/v1/chat/completions";
const nim = "https://integrate.api.nvidia.com/v1/chat/completions";
const food = { name: "Nasi", grams: 100, kcal: 130, p: 2, c: 28, f: 0.5 };
const jpeg = "data:image/jpeg;base64,/9j/AAAA";
const ok = (value: unknown = food) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
const request = (body: unknown = { text: "Nasi" }, signal?: AbortSignal) =>
  POST(
    new Request("http://localhost/api/scan", {
      method: "POST",
      headers: { Authorization: "Bearer owner-session" },
      body: JSON.stringify(body),
      signal,
    }),
  );
function setup(
  t: TestContext,
  reply: (url: string) => Response,
  verified = true,
) {
  process.env.SCAN_EMAIL = owner;
  process.env.OPENROUTER_API_KEY = "router-test";
  process.env.NVIDIA_API_KEY = "nim-test";
  delete process.env.OPENROUTER_MODEL;
  delete process.env.NVIDIA_MODEL;
  t.mock.method(cloud.auth, "getUser", async () => ({
    data: {
      user: {
        email: owner,
        email_confirmed_at: verified ? "2026-01-01" : null,
      },
    },
  }));
  const calls: { url: string; auth: string; body: any }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    calls.push({
      url,
      auth: new Headers(init.headers).get("Authorization"),
      body,
    });
    return reply(url);
  });
  return calls;
}
test("OpenRouter is first for JPEG, text, Coach and daily analysis, with no session or secrets in payloads", async (t) => {
  let result: unknown = { foods: [food] };
  const calls = setup(t, () => ok(result));
  assert.deepEqual(await GET().json(), {
    enabled: true,
    primary: "OpenRouter",
  });
  for (const body of [
    { image: jpeg, task: "items" },
    { text: "Nasi", task: "items" },
  ]) {
    const res = await request(body);
    assert.equal(aiSource(res), "OpenRouter");
    assert.equal((await res.json()).foods[0].kcal, 130);
  }
  assert.equal(calls[0].body.messages[1].content[1].image_url.url, jpeg);
  result = { advice: "Siap", workouts: [{ activity: "Lari", minutes: 15 }] };
  const coach = await request({ text: "Catat lari 15 menit", task: "coach" });
  assert.equal((await coach.json()).workouts[0].minutes, 15);
  assert.deepEqual(
    await (await request({ text: "{}", task: "Analisis hari ini" })).json(),
    { advice: "Siap" },
  );
  assert.equal(calls.length, 4);
  for (const c of calls) {
    assert.equal(c.url, router);
    assert.equal(c.auth, "Bearer router-test");
    assert.equal(
      c.body.model,
      c === calls[0] ? "openrouter/free" : "google/gemma-4-26b-a4b-it:free",
    );
    assert.equal(c.body.response_format.type, "json_object");
    assert.doesNotMatch(
      JSON.stringify(c.body),
      /owner-session|router-test|nim-test|demo@example/,
    );
  }
});
test("Coach chat strips suggestions even when a model repeats earlier drafts", async (t) => {
  const workout = { activity: "Lari", minutes: 15 };
  const advice = "Kamu bisa mencoba nasi dan telur.";
  const model = { foods: [food], workouts: [workout], advice };
  const calls = setup(t, () => ok(model));
  const context = {
    history: [{ question: "Catat lari", answer: "Draf sudah siap" }],
    draft: { foods: [food], workouts: [workout] },
  };
  for (const message of [
    "Beri ide makan berikutnya",
    "Analisis hari ini",
    "Evaluasi 7 hari terakhir",
    "Berapa kalori nasi 100 gram?",
    "Gue tadi makan nasi dan lari 15 menit",
    "Buat menu buat besok",
    "Jangan catat dulu",
    "Kalau gue catat ini, apa efeknya?",
    "Catat ini perlu gak?",
    "Koreksi kalau gue salah",
    "Tolong jelasin draf tadi",
    "Catat nasi, eh batal",
    "Catatan gue lengkap belum?",
    "Catat",
  ]) {
    const res = await request({
      task: "coach",
      text: JSON.stringify({ ...context, message }),
    });
    assert.equal(res.status, 200, message);
    assert.deepEqual(
      await res.json(),
      { foods: [], workouts: [], advice },
      message,
    );
    assert.doesNotMatch(
      calls.at(-1).body.messages[0].content,
      /"foods"|"workouts"/,
    );
  }
  for (const message of [
    "Catat nasi dan lari 15 menit",
    "Coach, tolong catetin nasi",
    "Bikin draf nasi",
    "Masukin ke jurnal nasi",
    "Koreksi larinya jadi 15 menit",
    "Ubah draf nasi jadi 100 gram",
  ]) {
    const res = await request({
      task: "coach",
      text: JSON.stringify({ ...context, message }),
    });
    const result = await res.json();
    assert.equal(result.workouts.length, 1, message);
    assert.equal(result.foods.length, 1, message);
  }
  const noDraft = await request({
    task: "coach",
    text: JSON.stringify({ message: "Koreksi lari jadi 15 menit" }),
  });
  assert.deepEqual(await noDraft.json(), { foods: [], workouts: [], advice });
});
test("Coach never converts a standalone estimate into a draft on fallback", async (t) => {
  let reply: unknown = food;
  setup(t, (url) =>
    url === router
      ? new Response("", { status: 429, headers: { "Retry-After": "0" } })
      : ok(reply),
  );
  const payload = {
    task: "coach",
    text: JSON.stringify({ message: "Estimasi nasi putih" }),
  };
  const noAdvice = await request(payload);
  assert.equal(noAdvice.status, 422);
  assert.deepEqual(Object.keys(await noAdvice.json()), ["error"]);
  reply = { ...food, advice: "Sekitar 130 kkal." };
  const res = await request(payload);
  assert.equal(aiSource(res), "NVIDIA NIM · cadangan");
  assert.deepEqual(await res.json(), {
    foods: [],
    workouts: [],
    advice: "Sekitar 130 kkal.",
  });
});
test("OpenRouter alone works and owner verification still gates all requests", async (t) => {
  const calls = setup(t, () => ok(), false);
  delete process.env.NVIDIA_API_KEY;
  assert.equal((await request()).status, 403);
  delete process.env.SCAN_EMAIL;
  assert.equal((await request()).status, 503);
  assert.equal(calls.length, 0);
});
test("Single provider configuration, model overrides, and safe quota errors", async (t) => {
  let status = 200;
  const calls = setup(t, () =>
    status === 200
      ? ok()
      : Response.json({ error: { message: "private error" } }, { status }),
  );
  delete process.env.NVIDIA_API_KEY;
  process.env.OPENROUTER_MODEL = "custom/model";
  assert.equal((await request()).status, 200);
  assert.equal(calls[0].body.model, "custom/model");
  status = 402;
  const response = await request();
  assert.equal(response.status, 429);
  assert.doesNotMatch(await response.text(), /private error/);
  status = 200;
  process.env.NVIDIA_API_KEY = "nim-test";
  process.env.OPENROUTER_API_KEY = " ";
  process.env.NVIDIA_MODEL = "another/model";
  assert.equal((await GET().json()).primary, "NVIDIA NIM");
  assert.equal(aiSource(await request()), "NVIDIA NIM");
  assert.equal(calls[2].url, nim);
  assert.equal(calls[2].body.model, "another/model");
});
test("Switches once on credit exhaustion, throttling, model unavailable, network and invalid JSON", async (t) => {
  let simulate: () => Response;
  const calls = setup(t, (url) => (url === router ? simulate() : ok()));
  const scenarios = [
    ...[402, 429, 404, 408, 503].map(
      (status) => () =>
        new Response("unavailable", {
          status,
          headers: { "Retry-After": "0" },
        }),
    ),
    () =>
      Response.json(
        { error: { code: 429 } },
        { headers: { "Retry-After": "0" } },
      ),
    () => {
      throw new DOMException("time", "TimeoutError");
    },
    () => {
      throw new TypeError("offline");
    },
    () => new Response("not json"),
    () => Response.json({ choices: [{ message: { content: "{" } }] }),
  ];
  for (simulate of scenarios) {
    calls.length = 0;
    const res = await request({ image: jpeg });
    assert.equal(aiSource(res), "NVIDIA NIM · cadangan");
    assert.deepEqual(await res.json(), food);
    assert.deepEqual(
      calls.map((c) => [c.url, c.auth]),
      [
        [router, "Bearer router-test"],
        [nim, "Bearer nim-test"],
      ],
    );
    assert.deepEqual(calls[0].body.messages, calls[1].body.messages);
    assert.equal(calls[1].body.response_format, undefined);
  }
});
test("Fallback diagnostics omit request data and upstream error text", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  let status = 404;
  let message = "No endpoints matching your data policy. Private details";
  setup(t, (url) =>
    url === nim
      ? ok()
      : Response.json(
          { error: { message } },
          { status, headers: { "Retry-After": "0" } },
        ),
  );
  await request({ image: jpeg });
  status = 429;
  message = "Temporarily rate-limited upstream: private details";
  await request();
  message = "Daily limit: private details";
  await request();
  assert.deepEqual(
    warn.mock.calls.map((c) => c.arguments),
    [
      ["OpenRouter fallback", "privacy"],
      ["OpenRouter fallback", "upstream-limit"],
      ["OpenRouter fallback", "daily-limit"],
    ],
  );
});
test("No retries for invalid requests, rejected content, unknown meals or cancelled requests", async (t) => {
  let reply: () => Response;
  const calls = setup(t, () => reply());
  for (reply of [
    () => new Response("", { status: 400 }),
    () => new Response("", { status: 403 }),
    () => Response.json({ choices: [{ finish_reason: "content_filter" }] }),
    () => ok({}),
    () => ok({ ...food, kcal: -4 }),
  ]) {
    calls.length = 0;
    assert.equal((await request()).ok, false);
    assert.equal(calls.length, 1);
  }
  calls.length = 0;
  assert.equal((await request(undefined, AbortSignal.abort())).ok, false);
  assert.equal(calls.length, 0);
});
test("A stalled primary times out within the combined budget before NIM runs", async (t) => {
  setup(t, () => ok());
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  const durations: number[] = [];
  t.mock.method(AbortSignal, "timeout", (ms: number) => {
    durations.push(ms);
    return timeout(ms === 15000 ? 5 : ms);
  });
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url === nim) return ok({ advice: "Siap" });
    assert.equal(url, router);
    return new Promise<Response>((_, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Primary did not abort")),
        500,
      );
      init.signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(init.signal.reason);
        },
        { once: true },
      );
    });
  });
  const result = await request({ task: "coach", text: "Jurnal" });
  assert.deepEqual(durations, [47000, 15000, 15000]);
  assert.equal(aiSource(result), "NVIDIA NIM · cadangan");
  assert.equal((await result.json()).advice, "Siap");
});
test("Coach switches from a throttled router to Lightning, then Super VL if needed", async (t) => {
  const calls = setup(t, (url) =>
    url === router
      ? new Response("", { status: 429, headers: { "Retry-After": "0" } })
      : calls.length === 2
        ? new Response("", { status: 503 })
        : ok({ advice: "Siap" }),
  );
  const response = await request({ task: "coach", text: "Analisis hari ini" });
  assert.equal(aiSource(response), "NVIDIA NIM · cadangan");
  assert.deepEqual(await response.json(), {
    advice: "Siap",
    foods: [],
    workouts: [],
  });
  assert.deepEqual(
    calls.map((c) => c.body.model),
    [
      "google/gemma-4-26b-a4b-it:free",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
    ],
  );
  assert.equal(calls[0].body.chat_template_kwargs, undefined);
  for (const c of calls.slice(1))
    assert.equal(c.body.chat_template_kwargs.enable_thinking, false);
});
test("Super VL handles photos first on NIM and an explicit override is respected", async (t) => {
  const calls = setup(t, () => ok());
  delete process.env.OPENROUTER_API_KEY;
  await request({ image: jpeg });
  assert.equal(calls[0].body.model, "nvidia/nemotron-3.5-super-vl-120b-a12b");
  process.env.NVIDIA_MODEL = "custom/nim";
  await request();
  assert.equal(calls[1].body.model, "custom/nim");
  assert.equal(calls[1].body.chat_template_kwargs, undefined);
});
test("Gallery can recover from router throttling and an unavailable Super VL via a second vision model", async (t) => {
  const calls = setup(t, (url) =>
    url === router
      ? new Response("", { status: 429, headers: { "Retry-After": "0" } })
      : calls.length === 2
        ? new Response("", { status: 503 })
        : ok({ foods: [food] }),
  );
  const res = await request({ task: "items", image: jpeg });
  assert.equal(aiSource(res), "NVIDIA NIM · cadangan");
  assert.equal((await res.json()).foods[0].name, "Nasi");
  assert.deepEqual(
    calls.map((c) => c.body.model),
    [
      "openrouter/free",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ],
  );
  for (const c of calls) {
    assert.equal(c.body.stream, false);
    assert.equal(c.body.messages[1].content[1].image_url.url, jpeg);
  }
});
test("Reviewed gallery scans never replace failed vision with fixed CLIP portions", async (t) => {
  const calls = setup(t, () => new Response("", { status: 503 }));
  const res = await request({ task: "items", image: jpeg, review: true });
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.match(body.error, /deskripsi makanan/);
  assert.equal(body.foods, undefined);
  assert.ok(calls.length > 0);
  assert.equal(res.headers.get("X-Porsi-Provider"), null);
});
test("Image fallback respects NIM access, moderation, quota and model overrides", async (t) => {
  let status = 429;
  const calls = setup(t, () => new Response("", { status }));
  delete process.env.OPENROUTER_API_KEY;
  for (status of [429, 401, 403, 400, 503]) {
    if (status === 503) process.env.NVIDIA_MODEL = "custom/vision";
    calls.length = 0;
    assert.equal((await request({ image: jpeg })).ok, false);
    assert.equal(calls.length, 1);
  }
});
test("A slow NIM can recover on Super VL and a final timeout is reported as 504", async (t) => {
  setup(t, () => ok());
  delete process.env.OPENROUTER_API_KEY;
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, "timeout", (ms: number) =>
    timeout(ms === 47000 ? 500 : 5),
  );
  let slow = false;
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      if (!slow && JSON.parse(String(init.body)).model.includes("super-vl"))
        return ok({ advice: "Siap" });
      return new Promise<Response>((_, reject) => {
        const timer = setTimeout(() => reject(new Error("Missing abort")), 300);
        init.signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(init.signal.reason);
          },
          { once: true },
        );
      });
    },
  );
  const input = { task: "coach", text: "Catat nasi" };
  assert.equal((await request(input)).status, 200);
  slow = true;
  const response = await request(input);
  assert.equal(response.status, 504);
  assert.match((await response.json()).error, /Coach terlalu lama/);
  assert.equal(fetchMock.mock.callCount(), 4);
});
test("NIM does not retry quota, moderation or authentication errors on a second model", async (t) => {
  let status = 429;
  const calls = setup(t, () => new Response("", { status }));
  delete process.env.OPENROUTER_API_KEY;
  for (status of [429, 402, 401, 403, 400]) {
    calls.length = 0;
    assert.equal((await request()).ok, false);
    assert.equal(calls.length, 1);
  }
});
test("Honors Retry-After, recovers primary and never loops if both fail", async (t) => {
  let now = 1000000000;
  t.mock.method(Date, "now", () => now);
  const calls = setup(
    t,
    () => new Response("", { status: 429, headers: { "Retry-After": "30" } }),
  );
  assert.equal((await request()).status, 429);
  assert.equal((await request()).status, 429);
  now += 31000;
  assert.equal((await request()).status, 429);
  assert.deepEqual(
    calls.map((c) => c.url),
    [router, nim, nim, router, nim],
  );
});

test("Photo routing respects an explicit OpenRouter model", async (t) => {
  const calls = setup(t, () => ok());
  process.env.OPENROUTER_MODEL = "custom/vision";
  assert.equal((await request({ image: jpeg })).status, 200);
  assert.equal(calls[0].body.model, "custom/vision");
});

test("A deliberate photo retry uses only a server-selected free endpoint", async (t) => {
  const calls = setup(t, () => ok({ foods: [food] }));
  const input = {
    task: "items",
    image: jpeg,
    retryPhoto: true,
    model: "other/model",
  };
  assert.equal((await request(input)).status, 200);
  assert.equal(calls[0].body.model, "particle-ai/particle-1:free");
  await request({ text: "Nasi", retryPhoto: true });
  assert.equal(calls[1].body.model, "google/gemma-4-26b-a4b-it:free");
  process.env.OPENROUTER_MODEL = "custom/vision";
  await request(input);
  assert.equal(calls[2].body.model, "custom/vision");
});
test("Photo outages explain that the selected image can be reused", async (t) => {
  setup(t, () => new Response("", { status: 503 }));
  const result = await request({ image: jpeg, task: "items" });
  assert.equal(result.status, 503);
  assert.match((await result.json()).error, /Foto masih ada/);
});
