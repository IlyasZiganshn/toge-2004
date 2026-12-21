/** Composites WebGL + windshield canvases with mixed Web Audio into MP4/WebM video. */
export type RecorderState = { recording: boolean; elapsed: number; mime: string };

const MIME_ORDER = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  return MIME_ORDER.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

export function createRecorder(
  gameCanvas: HTMLCanvasElement,
  glassCanvas: HTMLCanvasElement,
  getAudioStream: () => MediaStream | null,
  onState: (s: RecorderState) => void,
) {
  let mr: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let raf = 0;
  let startMs = 0;
  let mime = "";
  const off = document.createElement("canvas");
  const ctx = off.getContext("2d");

  const draw = () => {
    if (!mr || !ctx) return;
    const w = Math.min(1920, gameCanvas.width || 1280);
    const h = Math.min(1080, gameCanvas.height || 720);
    if (off.width !== w || off.height !== h) {
      off.width = w;
      off.height = h;
    }
    ctx.drawImage(gameCanvas, 0, 0, w, h);
    ctx.drawImage(glassCanvas, 0, 0, w, h);
    onState({ recording: true, elapsed: (performance.now() - startMs) / 1000, mime });
    raf = requestAnimationFrame(draw);
  };

  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (mr && mr.state !== "inactive") mr.stop();
  };

  const start = (): boolean => {
    if (!ctx || typeof MediaRecorder === "undefined") return false;
    mime = pickMime();
    const w = Math.min(1920, gameCanvas.width || 1280);
    const h = Math.min(1080, gameCanvas.height || 720);
    off.width = w;
    off.height = h;
    ctx.drawImage(gameCanvas, 0, 0, w, h);
    ctx.drawImage(glassCanvas, 0, 0, w, h);

    const stream = off.captureStream(30);
    const aStream = getAudioStream();
    if (aStream) {
      for (const track of aStream.getAudioTracks()) stream.addTrack(track);
    }
    chunks = [];
    try {
      mr = new MediaRecorder(
        stream,
        mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000 } : undefined,
      );
    } catch {
      return false;
    }
    mime = mr.mimeType || mime || "video/webm";
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    mr.onstop = () => {
      const ext = mime.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: mime });
      chunks = [];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      a.download = `toge-2004-${stamp}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 15_000);
      mr = null;
      onState({ recording: false, elapsed: 0, mime });
    };
    startMs = performance.now();
    mr.start(250);
    raf = requestAnimationFrame(draw);
    onState({ recording: true, elapsed: 0, mime });
    return true;
  };

  return {
    get supported() {
      return typeof MediaRecorder !== "undefined" && !!ctx;
    },
    get recording() {
      return !!mr;
    },
    toggle() {
      if (mr) stop();
      else start();
    },
    stop,
  };
}
