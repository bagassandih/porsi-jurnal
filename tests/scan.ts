import "./helpers/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { cloud } from "../app/cloud";
import { GET, POST } from "../app/api/scan/route";
const post = (input: unknown, token = "demo") =>
  POST(
    new Request("http://localhost/api/scan", {
      method: "POST",
      headers: { authorization: "Bearer " + token },
      body: JSON.stringify(input),
    }),
  );
test("AI disabled without key, verified owner required, validate request and response", async (t) => {
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.NVIDIA_API_KEY;
  assert.equal((await GET().json()).enabled, false);
  assert.equal((await post({ text: "Nasi" })).status, 503);
  process.env.NVIDIA_API_KEY = "fake-key";
  process.env.SCAN_EMAIL = "owner@example.invalid";
  assert.equal((await post({ text: "Nasi" }, "")).status, 401);
  let email = "someone@example.invalid";
  t.mock.method(cloud.auth, "getUser", async () => ({
    data: { user: { email, email_confirmed_at: "2026-01-01" } },
  }));
  assert.equal((await post({ text: "Nasi" })).status, 403);
  email = process.env.SCAN_EMAIL;
  assert.equal((await post({ text: " " })).status, 400);
  assert.equal((await post({ image: "https://external.invalid" })).status, 400);
  const meal = { name: "Nasi", kcal: 130, grams: 100, p: 2.7, c: 28, f: 0.3 };
  let reply = meal,
    status = 200;
  const upstream = t.mock.method(
    globalThis,
    "fetch",
    async (_url: unknown, init: RequestInit) => {
      const data = JSON.parse(String(init.body));
      assert.ok(!String(init.body).includes(email));
      assert.equal(data.messages.length, 2);
      return Response.json(
        { choices: [{ message: { content: JSON.stringify(reply) } }] },
        { status },
      );
    },
  );
  assert.deepEqual(await (await post({ text: "Nasi" })).json(), meal);
  assert.deepEqual(
    await (await post({ image: "data:image/jpeg;base64,/9j/AAAA" })).json(),
    meal,
  );
  reply = { ...meal, p: -1 };
  assert.equal((await post({ text: "Nasi" })).status, 422);
  status = 429;
  assert.equal((await post({ text: "Nasi" })).status, 429);
  assert.equal(upstream.mock.callCount(), 4);
});
