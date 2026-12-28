import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  startDictation,
  type Recognition,
  type MicState,
} from "../app/dictation";

function setup(t: TestContext, initial = "") {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let transcript = initial,
    state: MicState = "idle",
    info = "";
  const sessions: Mic[] = [];
  class Mic implements Recognition {
    lang = "";
    continuous = false;
    interimResults = false;
    stopped = false;
    aborted = false;
    onstart: Recognition["onstart"];
    onresult: Recognition["onresult"];
    onerror: Recognition["onerror"];
    onend: Recognition["onend"];
    start() {
      sessions.push(this);
      this.onstart();
    }
    abort() {
      this.aborted = true;
      this.onend();
    }
    stop() {
      this.stopped = true;
    }
    words(...words: string[]) {
      this.onresult({
        results: words.map((transcript, i) => ({
          0: { transcript },
          isFinal: i < words.length - 1,
        })),
      });
    }
  }
  const control = startDictation(
    Mic,
    initial,
    (text) => {
      transcript = text;
    },
    (s, msg) => {
      state = s;
      info = msg;
    },
  );
  return {
    control,
    sessions,
    get transcript() {
      return transcript;
    },
    get state() {
      return state;
    },
    get info() {
      return info;
    },
  };
}
test("Dikte mempertahankan teks lama, revisi sementara dan kalimat setelah jeda", (t) => {
  const run = setup(t, "Sarapan");
  const [mic] = run.sessions;
  assert.equal(mic.lang, "id-ID");
  assert.ok(mic.continuous && mic.interimResults);
  mic.words("nas");
  mic.words("nasi", "ayam");
  assert.equal(run.transcript, "Sarapan nasi ayam");
  mic.onend();
  assert.equal(run.state, "resuming");
  t.mock.timers.tick(300);
  const next = run.sessions[1];
  assert.equal(run.state, "listening");
  next.words("dua");
  mic.words("hasil terlambat");
  run.control.stop();
  assert.ok(next.stopped);
  next.words("dua telur");
  next.onend();
  t.mock.timers.tick(4000);
  assert.equal(run.transcript, "Sarapan nasi ayam dua telur");
  assert.equal(run.state, "idle");
  assert.equal(run.sessions.length, 2);
});
test("Izin ditolak atau perangkat bermasalah tidak memicu permintaan ulang", (t) => {
  const run = setup(t);
  run.sessions[0].onerror({ error: "not-allowed" });
  t.mock.timers.tick(9000);
  assert.equal(run.sessions.length, 1);
  assert.equal(run.state, "idle");
  assert.match(run.info, /Izinkan/);
});
test("Tutup formulir dan Selesai membatalkan sambungan ulang", (t) => {
  const run = setup(t);
  run.sessions[0].onend();
  run.control.stop();
  t.mock.timers.tick(2000);
  assert.equal(run.sessions.length, 1);
  assert.equal(run.state, "idle");
});
test("Sesi dibatalkan ketika editor ditutup", (t) => {
  const run = setup(t);
  run.control.cancel(true);
  assert.ok(run.sessions[0].aborted);
  t.mock.timers.tick(3000);
  assert.equal(run.sessions.length, 1);
});
test("Jeda tanpa suara dapat disambung dan jumlah percobaan dibatasi", (t) => {
  const run = setup(t);
  for (let i = 0; i < 4; i++) {
    const mic = run.sessions[i];
    mic.onerror({ error: "no-speech" });
    mic.onend();
    t.mock.timers.tick(1500);
  }
  assert.equal(run.sessions.length, 4);
  assert.equal(run.state, "idle");
  assert.match(run.info, /Belum terdengar/);
});
test("Dikte berhenti otomatis pada batas waktu", (t) => {
  const run = setup(t);
  t.mock.timers.tick(120000);
  assert.equal(run.state, "idle");
  assert.ok(run.sessions[0].aborted);
});
test("Batas karakter, hasil lama dan pencabutan sesi tidak merusak teks", (t) => {
  const run = setup(t, "a".repeat(796));
  run.sessions[0].words("pisang");
  assert.equal(run.transcript.length, 800);
  assert.equal(run.state, "idle");
  assert.ok(run.sessions[0].aborted);
  run.sessions[0].words("b");
  assert.equal(run.transcript.length, 800);
});
