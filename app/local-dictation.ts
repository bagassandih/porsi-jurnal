import type { MicState } from "./dictation";
export type LocalState = MicState | "loading" | "transcribing";

export function preferLocal(browser: object = globalThis.navigator) {
  return !!browser && "brave" in browser;
}

export function audible(samples: Float32Array) {
  // Reject silent or very short captures before loading the model.
  if (samples.length < 4000) return false;
  let loud = 0;
  for (const s of samples)
    if (Math.abs(s) > 0.005 && ++loud >= 160) return true;
  return false;
}

async function decode(blob: Blob) {
  const decoder = new OfflineAudioContext(1, 1, 16000);
  const audio = await decoder.decodeAudioData(await blob.arrayBuffer());
  return audio.getChannelData(0).slice();
}

export const localAudio = {
  open: () =>
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } }),
  record: (stream: MediaStream) => new MediaRecorder(stream),
  decode,
  worker: () => new Worker("/voice-worker.js", { type: "module" }),
};

export function startLocalDictation(
  initial: string,
  write: (text: string) => void,
  state: (next: LocalState, message: string) => void,
  audio = localAudio,
) {
  let done = false,
    stopping = false;
  let stream: MediaStream, recorder: MediaRecorder, worker: Worker;
  const chunks: Blob[] = [];
  let timer: ReturnType<typeof setTimeout>;
  const failure =
    "Dikte lokal belum berhasil. Cek koneksi untuk memuat model, lalu coba lagi atau ketik deskripsi.";
  function release() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
  }
  function end(message = "", silent = false) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    release();
    worker?.terminate();
    chunks.length = 0;
    if (!silent) state("idle", message);
  }
  function stop() {
    if (done || stopping) return;
    if (!recorder) return end();
    stopping = true;
    state("stopping", "");
    clearTimeout(timer);
    timer = setTimeout(
      () => end("Rekaman tidak bisa dibaca. Coba lagi."),
      10000,
    );
    try {
      if (recorder.state !== "inactive") recorder.stop();
    } catch {
      end("Rekaman gagal diselesaikan. Coba lagi.");
    } finally {
      release();
    }
  }
  async function transcribe() {
    if (done) return;
    release();
    if (!stopping)
      return end("Mikrofon terputus. Periksa perangkat lalu coba lagi.");
    try {
      const samples = await audio.decode(
        new Blob(chunks, { type: recorder.mimeType }),
      );
      chunks.length = 0;
      if (done) return;
      if (!audible(samples))
        return end("Suara belum terdengar. Periksa mikrofon dan coba lagi.");
      clearTimeout(timer);
      timer = setTimeout(() => end(failure), 180000);
      state("loading", "");
      worker = audio.worker();
      worker.onerror = () => end(failure);
      worker.onmessage = ({ data }) => {
        if (done) return;
        if (data.stage === "loading") return state("loading", data.mb + " MB");
        if (data.stage === "transcribing") return state("transcribing", "");
        if (data.stage !== "done") return end(failure);
        if (!data.text)
          return end("Ucapan belum dikenali. Coba lagi atau ketik deskripsi.");
        const value = [initial.trimEnd(), data.text].filter(Boolean).join(" ");
        write(value.slice(0, 800));
        end(
          value.length > 800
            ? "Deskripsi dipotong sampai 800 karakter."
            : "Cek nama makanan dan jumlahnya sebelum menghitung estimasi.",
        );
      };
      worker.postMessage(samples, [samples.buffer]);
    } catch {
      end("Rekaman tidak bisa diproses. Coba lagi atau ketik deskripsi.");
    }
  }
  async function begin() {
    state("starting", "");
    try {
      stream = await audio.open();
      if (done) return release();
      recorder = audio.record(stream);
      recorder.ondataavailable = ({ data }) => {
        if (!done && data.size) chunks.push(data);
      };
      recorder.onerror = () =>
        end("Mikrofon bermasalah. Periksa perangkat dan coba lagi.");
      recorder.onstop = transcribe;
      recorder.start();
      timer = setTimeout(stop, 120000);
      state("listening", "");
    } catch (error) {
      end(
        error instanceof Error && error.name === "NotAllowedError"
          ? "Izinkan mikrofon untuk Porsi di pengaturan situs dan pengaturan privasi laptop."
          : "Mikrofon tidak bisa dibuka. Periksa perangkat masukan atau ketik deskripsi.",
      );
    }
  }
  void begin();
  return {
    stop,
    cancel(silent = false) {
      end("", silent);
    },
  };
}
