// Some mobile engines end the session after every pause, even in continuous mode.
type Result = { 0?: { transcript: string }; isFinal: boolean };
export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: () => void;
  onresult: (event: { results: ArrayLike<Result> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};

export type MicState =
  "idle" | "starting" | "listening" | "resuming" | "stopping";

const errors: Record<string, string> = {
  "not-allowed": "Izinkan mikrofon di pengaturan situs, lalu coba lagi.",
  "service-not-allowed":
    "Layanan dikte diblokir browser. Coba buka di Chrome atau Safari, atau pakai mikrofon keyboard.",
  "audio-capture":
    "Mikrofon tidak tersedia. Tutup aplikasi lain yang sedang memakai mikrofon.",
  network:
    "Layanan dikte browser tidak terhubung. Cek koneksi atau coba mikrofon keyboard.",
  "language-not-supported":
    "Dikte bahasa Indonesia belum tersedia di browser ini. Gunakan mikrofon keyboard.",
  aborted: "Dikte terhenti. Tekan Mulai dikte untuk melanjutkan.",
};

export function speechEngine() {
  type Engine = new () => Recognition;
  const browser = window as Window & {
    SpeechRecognition?: Engine;
    webkitSpeechRecognition?: Engine;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export function startDictation(
  Engine: new () => Recognition,
  initial: string,
  write: (text: string) => void,
  state: (next: MicState, message: string) => void,
) {
  let session: Recognition | undefined;
  let done = false,
    stopping = false,
    empty = 0;
  let text = initial;
  let retry: ReturnType<typeof setTimeout>,
    finish: ReturnType<typeof setTimeout>;
  const limit = setTimeout(
    () => end("Dikte mencapai 2 menit. Tekan Mulai dikte untuk melanjutkan."),
    120000,
  );
  function end(message = "", silent = false) {
    if (done) return;
    done = true;
    clearTimeout(limit);
    clearTimeout(retry);
    clearTimeout(finish);
    const current = session;
    session = undefined;
    try {
      current?.abort();
    } catch {
      /* already disconnected */
    }
    if (!silent) state("idle", message);
  }
  function begin() {
    if (done || stopping) return;
    const prefix = text.trimEnd();
    state(empty || prefix !== initial.trimEnd() ? "resuming" : "starting", "");
    try {
      const mic = new Engine();
      session = mic;
      mic.lang = "id-ID";
      mic.continuous = true;
      mic.interimResults = true;
      mic.onstart = () => {
        if (session === mic && !stopping) state("listening", "");
      };
      mic.onresult = ({ results }) => {
        if (session !== mic) return;
        // Each event contains the full set of results for this recognition.
        // Rebuild from the session prefix instead of appending interim text.
        const words = Array.from(results, (r) => r[0]?.transcript.trim() ?? "")
          .filter(Boolean)
          .join(" ");
        if (!words) return;
        text = [prefix, words].filter(Boolean).join(" ").slice(0, 800);
        write(text);
        if (text.length >= 800) end("Deskripsi sudah mencapai 800 karakter.");
      };
      mic.onerror = ({ error }) => {
        if (session !== mic) return;
        if (stopping) return end();
        if (error === "no-speech") return;
        end(
          errors[error] ??
            "Dikte tidak tersedia. Coba mikrofon keyboard atau ketik deskripsi.",
        );
      };
      mic.onend = () => {
        if (session !== mic) return;
        session = undefined;
        if (stopping) return end();
        empty = text.trimEnd() === prefix ? empty + 1 : 0;
        if (empty > 3)
          return end(
            "Belum terdengar suara. Coba lagi atau gunakan mikrofon keyboard.",
          );
        state("resuming", "");
        retry = setTimeout(begin, 300 * Math.max(1, empty));
      };
      mic.start();
    } catch (err) {
      end(
        err instanceof Error && err.name === "NotAllowedError"
          ? errors["not-allowed"]
          : "Dikte tidak bisa dimulai. Coba mikrofon keyboard atau ketik deskripsi.",
      );
    }
  }
  begin();
  return {
    stop() {
      if (done || stopping) return;
      stopping = true;
      if (!session) return end();
      state("stopping", "");
      // Let the engine deliver its last final transcript before releasing it.
      finish = setTimeout(() => end(), 1500);
      try {
        session.stop();
      } catch {
        end();
      }
    },
    cancel(silent = false) {
      end("", silent);
    },
  };
}
