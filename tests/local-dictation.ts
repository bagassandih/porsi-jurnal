import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
import {
  startLocalDictation,
  preferLocal,
  type LocalState,
} from "../app/local-dictation";

function setup(
  t: TestContext,
  opts: { silent?: boolean; denied?: boolean; initial?: string } = {},
) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let state: LocalState = "idle",
    message = "",
    text = opts.initial ?? "Nasi";
  let released = false,
    terminated = false,
    started = false,
    submitted = false;
  const samples = new Float32Array(16000).fill(opts.silent ? 0 : 0.02);
  const recording = {
    start() {
      started = true;
    },
    stop() {
      this.ondataavailable({ data: new Blob(["sample"]) });
      this.onstop();
    },
    mimeType: "audio/webm",
    state: "recording",
  } as unknown as MediaRecorder;
  const worker = {
    terminate() {
      terminated = true;
    },
    postMessage(chunk: Float32Array) {
      assert.ok(released);
      assert.equal(chunk, samples);
      submitted = true;
    },
  } as unknown as Worker;
  const send = (stage: string, words?: string) =>
    worker.onmessage({ data: { stage, text: words } } as MessageEvent);
  const control = startLocalDictation(
    text,
    (v) => {
      text = v;
    },
    (s, m) => {
      state = s;
      message = m;
    },
    {
      open: async () => {
        if (opts.denied) throw new DOMException("Blocked", "NotAllowedError");
        return {
          getTracks: () => [
            {
              stop() {
                released = true;
              },
            },
          ],
        } as unknown as MediaStream;
      },
      record: () => recording,
      decode: async (blob) => {
        assert.equal(blob.size, 6);
        return samples;
      },
      worker: () => worker,
    },
  );
  return {
    control,
    send,
    recording,
    get result() {
      return { state, message, text, released, started, terminated, submitted };
    },
  };
}
test("Brave prefers local capture even when Web Speech is exposed", () => {
  assert.equal(preferLocal({ brave: {} }), true);
  assert.equal(preferLocal({}), false);
});
test("Local recording stays open over pauses and releases mic before Indonesian transcription", async (t) => {
  const run = setup(t);
  await flush();
  t.mock.timers.tick(90000);
  assert.equal(run.result.state, "listening");
  assert.equal(run.result.released, false);
  run.control.stop();
  await flush();
  assert.ok(run.result.submitted && run.result.released);
  run.send("transcribing");
  assert.equal(run.result.state, "transcribing");
  run.send("done", "dan telur");
  assert.equal(run.result.text, "Nasi dan telur");
  assert.equal(run.result.state, "idle");
  assert.ok(run.result.terminated);
});
test("Cancelling while permission is pending releases the late stream without recording", async (t) => {
  const run = setup(t);
  run.control.cancel();
  await flush();
  assert.ok(
    run.result.released && !run.result.started && !run.result.submitted,
  );
});
test("Denied local microphone access explains the permission and never retries", async (t) => {
  const run = setup(t, { denied: true });
  await flush();
  t.mock.timers.tick(300000);
  assert.match(run.result.message, /Izinkan/);
  assert.equal(run.result.started, false);
});
test("Silent recording never loads Whisper or replaces text", async (t) => {
  const run = setup(t, { silent: true });
  await flush();
  run.control.stop();
  await flush();
  assert.equal(run.result.submitted, false);
  assert.equal(run.result.text, "Nasi");
  assert.match(run.result.message, /belum terdengar/);
});
test("Two minutes triggers transcription and closing the form discards a late result", async (t) => {
  const run = setup(t);
  await flush();
  t.mock.timers.tick(120000);
  await flush();
  assert.ok(run.result.released && run.result.submitted);
  run.control.cancel();
  run.send("done", "terlambat");
  assert.equal(run.result.text, "Nasi");
  assert.ok(run.result.terminated);
});
test("An external mic disconnect ends the recording and explains the interruption", async (t) => {
  const run = setup(t);
  await flush();
  run.recording.onstop(new Event("stop"));
  await flush();
  assert.equal(run.result.state, "idle");
  assert.match(run.result.message, /terputus/);
  assert.ok(run.result.released);
});
test("An unresponsive model times out with the previous description intact", async (t) => {
  const run = setup(t);
  await flush();
  run.control.stop();
  await flush();
  t.mock.timers.tick(180000);
  assert.equal(run.result.text, "Nasi");
  assert.ok(run.result.terminated);
  assert.match(run.result.message, /koneksi/);
});
