"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Mic,
  Pause,
  RotateCcw,
  Camera,
  Upload,
  Sprout,
  ArrowUp,
  Volume2,
  ShieldCheck,
  Headphones,
  X,
  CheckCircle2,
  FileText,
} from "lucide-react";
import type { AgentInstruction, CaseData } from "@/server/types";
import type { MicVAD } from "@ricky0123/vad-web";
import "./voice.css";

type View = CaseData & { agentInstruction: AgentInstruction };
type Caps = { voice: boolean; interpretation: boolean; ocr: boolean };
const phaseLabels: Record<string, string> = {
  idle: "आपकी बात, आपका अगला कदम",
  loading: "बात शुरू कर रही हूँ…",
  listening: "सुन रही हूँ… बोलिए",
  thinking: "आपकी बात समझ रही हूँ…",
  speaking: "सुनिए… बीच में भी बोल सकते हैं",
  paused: "बात रुकी हुई है",
  error: "फिर कोशिश कर सकते हैं",
  text: "लिखकर बातचीत",
};
async function loadVAD() {
  const scope = window as unknown as { vad?: { MicVAD: typeof MicVAD } };
  if (scope.vad) return scope.vad;
  for (const src of [
    "/voice-assets/ort.wasm.min.js",
    "/voice-assets/bundle.min.js",
  ])
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(
          Error("आवाज़ की पहचान के लिए जरूरी फाइल नहीं मिली। फिर कोशिश करें।"),
        );
      document.head.appendChild(script);
    });
  if (!scope.vad) throw Error("आवाज़ का इंजन तैयार नहीं हुआ।");
  return scope.vad;
}
function wav(samples: Float32Array) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (at: number, s: string) =>
    [...s].forEach((x, i) => v.setUint8(at + i, x.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, buf.byteLength - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) =>
    v.setInt16(
      44 + i * 2,
      Math.max(-1, Math.min(1, s)) * (s < 0 ? 32768 : 32767),
      true,
    ),
  );
  return new File([buf], "voice-turn.wav", { type: "audio/wav" });
}
export default function VoiceHome() {
  const [view, setView] = useState<View | null>(null),
    [caps, setCaps] = useState<Caps | null>(null),
    [phase, setPhase] = useState("idle"),
    [error, setError] = useState(""),
    [text, setText] = useState(""),
    [textMode, setTextMode] = useState(false),
    [hasCase, setHasCase] = useState(false),
    [camera, setCamera] = useState(false),
    [preview, setPreview] = useState(""),
    [uploadReady, setUploadReady] = useState(false),
    [details, setDetails] = useState(false);
  const current = useRef<View | null>(null),
    active = useRef(false),
    textOnly = useRef(false),
    epoch = useRef(0),
    vad = useRef<MicVAD | null>(null),
    mic = useRef<MediaStream | null>(null),
    cam = useRef<MediaStream | null>(null),
    player = useRef<AudioBufferSourceNode | null>(null),
    audioContext = useRef<AudioContext | null>(null),
    playback = useRef(""),
    completedPlayback = useRef(""),
    file = useRef<File | null>(null),
    fileRequestId = useRef(""),
    previewURL = useRef(""),
    video = useRef<HTMLVideoElement | null>(null),
    input = useRef<HTMLInputElement | null>(null),
    lastActivity = useRef(Date.now()),
    requestAbort = useRef<AbortController | null>(null),
    speechAbort = useRef<AbortController | null>(null),
    handled = useRef(new Set<string>()),
    maxSpeech = useRef<ReturnType<typeof setTimeout> | null>(null);
  async function api(path: string, body?: unknown, signal?: AbortSignal) {
    const r = await fetch(`/api/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers:
        body instanceof FormData
          ? undefined
          : { "Content-Type": "application/json" },
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
      signal,
    });
    const d = await r.json();
    if (!r.ok) {
      if (
        r.status === 401 ||
        r.status === 423 ||
        d.error === "inactive_profile"
      ) {
        stopDevices();
        current.current = null;
        setView(null);
        setHasCase(true);
        setPhase("paused");
      }
      throw Object.assign(
        new Error(d.message || "जवाब नहीं मिला। फिर कोशिश करें।"),
        { status: r.status },
      );
    }
    return d;
  }
  function closeCamera() {
    cam.current?.getTracks().forEach((t) => t.stop());
    cam.current = null;
    setCamera(false);
  }
  function silence(interrupted = true) {
    epoch.current++;
    speechAbort.current?.abort();
    const id = playback.current,
      c = current.current;
    playback.current = "";
    if (id && c && interrupted)
      void api("agent-playback", {
        caseId: c.id,
        playbackId: id,
        phase: "interrupted",
      }).catch(() => {});
    if (player.current) {
      player.current.onended = null;
      try {
        player.current.stop();
      } catch {}
      player.current = null;
    }
  }
  function stopDevices() {
    active.current = false;
    silence();
    requestAbort.current?.abort();
    if (maxSpeech.current) clearTimeout(maxSpeech.current);
    void vad.current?.destroy();
    vad.current = null;
    mic.current?.getTracks().forEach((t) => t.stop());
    mic.current = null;
    closeCamera();
  }
  function conceal() {
    stopDevices();
    current.current = null;
    setView(null);
    file.current = null;
    if (previewURL.current) URL.revokeObjectURL(previewURL.current);
    previewURL.current = "";
    setPreview("");
    setUploadReady(false);
    setHasCase(true);
  }
  function showError(e: unknown) {
    setError(
      e instanceof Error ? e.message : "कुछ दिक्कत हुई। फिर कोशिश करें।",
    );
    setPhase("error");
    if (!textOnly.current) void recovery("service-error");
  }
  async function recovery(name: string) {
    const context = audioContext.current;
    if (!context || context.state !== "running") return;
    silence();
    const generation = epoch.current;
    completedPlayback.current = "";
    try {
      const r = await fetch(`/voice-messages/${name}.wav`);
      if (!r.ok) return;
      const decoded = await context.decodeAudioData(await r.arrayBuffer());
      if (generation !== epoch.current) return;
      const source = context.createBufferSource();
      source.buffer = decoded;
      source.connect(context.destination);
      player.current = source;
      source.onended = () => {
        if (player.current === source) player.current = null;
        if (active.current && !textOnly.current) setPhase("listening");
      };
      source.start();
    } catch {}
  }
  async function say(v: View) {
    if (textOnly.current || !active.current) return;
    silence(false);
    const generation = epoch.current;
    completedPlayback.current = "";
    setPhase("thinking");
    const controller = new AbortController();
    speechAbort.current = controller;
    try {
      const r = await fetch("/api/agent-speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: v.id,
          promptId: v.agentInstruction.promptId,
          consent: true,
        }),
        signal: controller.signal,
      });
      if (!r.ok) {
        const d = await r.json();
        throw Error(d.message || "आवाज़ नहीं मिल पाई।");
      }
      const blob = await r.blob();
      if (generation !== epoch.current || !active.current) return;
      const id = r.headers.get("X-Playback-Id") || "";
      playback.current = id;
      const context = audioContext.current!;
      const decoded = await context.decodeAudioData(await blob.arrayBuffer());
      if (generation !== epoch.current || !active.current) return;
      const a = context.createBufferSource();
      a.buffer = decoded;
      a.connect(context.destination);
      player.current = a;
      a.onended = async () => {
        if (generation !== epoch.current) return;
        player.current = null;
        try {
          await api("agent-playback", {
            caseId: v.id,
            playbackId: id,
            phase: "completed",
          });
          if (generation === epoch.current) {
            completedPlayback.current = id;
            playback.current = "";
            setPhase("listening");
          }
        } catch (e) {
          if (generation === epoch.current) showError(e);
        }
      };
      a.start();
      if (generation === epoch.current) setPhase("speaking");
    } catch (e) {
      if (!controller.signal.aborted && generation === epoch.current)
        showError(e);
    }
  }
  async function openCamera() {
    if (cam.current) {
      setCamera(true);
      return;
    }
    const generation = epoch.current;
    setCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
        audio: false,
      });
      if (!active.current || generation !== epoch.current) {
        stream.getTracks().forEach((t) => t.stop());
        setCamera(false);
        return;
      }
      cam.current = stream;
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      if (video.current) {
        video.current.srcObject = stream;
        await video.current.play();
      }
    } catch {
      setCamera(false);
      setUploadReady(true);
      showError(
        Error(
          "कैमरे की अनुमति नहीं मिली। अपलोड कहिए और एक बड़े बटन से फोटो या PDF चुनिए।",
        ),
      );
      if (!textOnly.current) void recovery("camera-error");
    }
  }
  async function capture() {
    const el = video.current;
    if (!el?.videoWidth) {
      showError(
        Error("कैमरा तैयार नहीं है। कैमरा खोलो कहिए या कैमरे का बटन दबाइए।"),
      );
      return;
    }
    const generation = epoch.current;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 2200 / Math.max(el.videoWidth, el.videoHeight));
    canvas.width = Math.round(el.videoWidth * scale);
    canvas.height = Math.round(el.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(el, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) =>
      canvas.toBlob(r, "image/jpeg", 0.88),
    );
    if (!blob || generation !== epoch.current) return;
    choosePreview(
      new File([blob], "synthetic-photo.jpg", { type: "image/jpeg" }),
    );
    closeCamera();
  }
  function choosePreview(f: File) {
    file.current = f;
    fileRequestId.current = crypto.randomUUID();
    if (previewURL.current) URL.revokeObjectURL(previewURL.current);
    previewURL.current = f.type.startsWith("image/")
      ? URL.createObjectURL(f)
      : "";
    setPreview(previewURL.current);
  }
  async function upload(v: View) {
    if (!file.current) {
      showError(
        Error("इस फोन पर तस्वीर उपलब्ध नहीं है। फिर से लो या अपलोड कहिए।"),
      );
      return;
    }
    const f = new FormData();
    f.set("file", file.current);
    f.set("requestId", fileRequestId.current);
    f.set("expectedRevision", String(v.revision));
    f.set("synthetic", "true");
    try {
      const result = await api(`cases/${v.id}/document-jobs`, f);
      if (result.view) await accept(result.view);
      file.current = null;
      setPreview("");
      if (previewURL.current) URL.revokeObjectURL(previewURL.current);
    } catch (e) {
      showError(e);
    }
  }
  async function accept(v: View) {
    current.current = v;
    setView(v);
    lastActivity.current = Date.now();
    setError("");
    const action = v.agentInstruction.uiAction;
    // Starting speech changes the generation before the camera request is launched.
    void say(v);
    if (action && !handled.current.has(action.id)) {
      handled.current.add(action.id);
      if (action.type === "close_camera") closeCamera();
      if (action.type === "open_upload") setUploadReady(true);
      if (action.type === "open_camera") {
        setUploadReady(false);
        void openCamera();
      }
      if (action.type === "capture") void capture();
      if (action.type === "upload_document") void upload(v);
    }
    if (v.state === "paused") {
      conceal();
      setPhase("paused");
    } else if (textOnly.current) setPhase("text");
  }
  async function turn(
    value: string | File,
    event?: "file_selected" | "document_ready",
  ) {
    const v = current.current;
    if (!v) return;
    const heard = completedPlayback.current;
    silence();
    requestAbort.current?.abort();
    const controller = new AbortController();
    requestAbort.current = controller;
    const generation = epoch.current;
    setError("");
    setPhase("thinking");
    lastActivity.current = Date.now();
    let body: unknown;
    if (value instanceof File) {
      const f = new FormData();
      f.set("audio", value);
      f.set("requestId", crypto.randomUUID());
      f.set("expectedRevision", String(v.revision));
      f.set("promptId", v.agentInstruction.promptId);
      f.set("playbackId", heard);
      f.set("consent", "true");
      f.set("synthetic", "true");
      body = f;
    } else
      body = {
        requestId: crypto.randomUUID(),
        expectedRevision: v.revision,
        promptId: v.agentInstruction.promptId,
        text: value,
        source: event ? "event" : "text",
        event,
      };
    try {
      const result = await api(
        `cases/${v.id}/agent-turns`,
        body,
        controller.signal,
      );
      if (generation !== epoch.current || !active.current) return;
      if (result.deleted) {
        stopDevices();
        current.current = null;
        setView(null);
        setHasCase(false);
        setPhase("idle");
        return;
      }
      await accept(result);
    } catch (e) {
      if (!controller.signal.aborted && generation === epoch.current) {
        showError(e);
        if ((e as { status?: number }).status === 409) {
          try {
            const fresh = await api(`cases/${v.id}`);
            if (active.current) await accept(fresh);
          } catch {}
        }
      }
    }
  }
  async function start(typed = false) {
    stopDevices();
    setError("");
    setPhase("loading");
    textOnly.current = typed;
    setTextMode(typed);
    active.current = true;
    lastActivity.current = Date.now();
    try {
      if (!typed) {
        audioContext.current ||= new AudioContext();
        await audioContext.current.resume();
        if (!caps?.voice || !caps?.interpretation)
          throw Error(
            "लाइव आवाज़ की सेवा अभी जुड़ी नहीं है। लिखकर बातचीत शुरू कर सकते हैं।",
          );
        const permission = navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        const stream = await permission;
        if (!active.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mic.current = stream;
        const { MicVAD } = await loadVAD();
        vad.current = await MicVAD.new({
          model: "v5",
          baseAssetPath: "/voice-assets/",
          onnxWASMBasePath: "/voice-assets/",
          startOnLoad: false,
          audioContext: audioContext.current,
          getStream: async () => stream,
          resumeStream: async () => stream,
          pauseStream: async () => {},
          redemptionMs: 1000,
          preSpeechPadMs: 400,
          // A natural Hindi “हाँ” can be only 240 ms including silence.
          // Prompt completion and explicit transcription, not length, grant consent.
          minSpeechMs: 64,
          submitUserSpeechOnPause: true,
          onSpeechRealStart: () => {
            if (!active.current) return;
            if (player.current) {
              completedPlayback.current = "";
              silence();
            }
            setPhase("listening");
            if (maxSpeech.current) clearTimeout(maxSpeech.current);
            maxSpeech.current = setTimeout(() => {
              void vad.current?.pause().then(() => {
                if (active.current) void vad.current?.start();
              });
            }, 26000);
          },
          onSpeechEnd: async (samples) => {
            if (maxSpeech.current) clearTimeout(maxSpeech.current);
            if (active.current && samples.length < 28 * 16000)
              await turn(wav(samples));
          },
        });
      }
      await api("session", {});
      const status = await api("session");
      const v = status.hasCase
        ? await api("session/resume", { private: true })
        : await api("cases", { consent: true, language: "hi", keepCase: true });
      if (!active.current) return;
      if (!typed) await vad.current?.start();
      await accept(v);
      setHasCase(true);
    } catch (e) {
      stopDevices();
      showError(e);
      if (e instanceof DOMException && e.name === "NotAllowedError") {
        setError(
          "माइक्रोफोन की अनुमति नहीं मिली। फोन की वेबसाइट सेटिंग में अनुमति देकर फिर शुरू करें, या लिखकर बात करें।",
        );
        void recovery("microphone-error");
      }
    }
  }
  async function end() {
    conceal();
    setPhase("paused");
    try {
      await api("session/lock", {});
    } catch {}
    setHasCase(true);
  }
  useEffect(() => {
    let mounted = true;
    void api("capabilities").then((v) => mounted && setCaps(v));
    void api("session", {})
      .then((v) => mounted && setHasCase(v.hasCase))
      .catch(() => {});
    const hide = () => {
      if (document.hidden) {
        const hadCase = !!current.current;
        conceal();
        setPhase("paused");
        if (hadCase)
          navigator.sendBeacon(
            "/api/session/lock",
            new Blob(["{}"], { type: "application/json" }),
          );
      }
    };
    const leave = () => {
      stopDevices();
      if (current.current)
        navigator.sendBeacon(
          "/api/session/lock",
          new Blob(["{}"], { type: "application/json" }),
        );
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    const idle = setInterval(() => {
      if (active.current && Date.now() - lastActivity.current > 600000)
        void end();
    }, 10000);
    return () => {
      mounted = false;
      stopDevices();
      clearInterval(idle);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
    // Callbacks deliberately use refs for the current case and device lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (view?.agent?.stage !== "processing" || !view.agent.jobId) return;
    let stopped = false;
    const id = view.id,
      jobId = view.agent.jobId;
    let count = 0;
    const timer = setInterval(() => {
      if (stopped || !active.current) return;
      void api(`cases/${id}/document-jobs/${jobId}`)
        .then(async (d) => {
          if (stopped) return;
          if (["completed", "failed"].includes(d.status)) {
            stopped = true;
            clearInterval(timer);
            await turn("", "document_ready");
          } else if (++count >= 90) {
            stopped = true;
            clearInterval(timer);
            showError(
              Error(
                "जाँच में अधिक समय लग रहा है। आपकी जाँच सुरक्षित है; दोबारा बात शुरू कर सकते हैं।",
              ),
            );
          }
        })
        .catch((e) => {
          stopped = true;
          clearInterval(timer);
          showError(e);
        });
    }, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.id, view?.agent?.jobId, view?.agent?.stage]);
  const calling = active.current,
    caption = view?.agentInstruction.spokenText;
  return (
    <div className="voice-home" lang="hi">
      <header className="vh-header">
        <Link href="/" className="vh-brand">
          <span>
            <Sprout size={29} />
          </span>
          <strong>
            Kisan<span>Voice</span>
          </strong>
        </Link>
        <span className="vh-language">हिंदी · भोजपुरी परीक्षण</span>
        <button
          className="vh-help"
          onClick={() => (view ? void turn("मदद") : setDetails(!details))}
        >
          <Headphones size={20} /> मदद
        </button>
      </header>
      <main className="vh-main">
        <div className="vh-eyebrow">
          <span className={caps?.voice ? "live-dot" : ""} />
          {!caps
            ? "आवाज़ की सेवा जाँच रही हूँ…"
            : caps.voice
              ? "आवाज़ की सेवा जुड़ी है"
              : "आवाज़ की सेवा का इंतज़ार"}{" "}
          <span>· केवल काल्पनिक जानकारी</span>
        </div>
        {!view && (
          <>
            <p className="vh-kicker">कागज और फॉर्म की उलझन?</p>
            <h1>
              आप बस बताइए।
              <br />
              <em>हम साथ चलेंगे।</em>
            </h1>
            <p className="vh-intro">
              अपनी खेती की परेशानी अपनी भाषा में कहिए। एक-एक बात पूछकर, कागज की
              फोटो से अगले कदम तक मदद मिलेगी।
            </p>
          </>
        )}
        {view && (
          <p className="vh-person">
            {view.facts.name
              ? `${view.facts.name} के साथ`
              : "एक कदम, आपकी रफ़्तार से"}
          </p>
        )}
        <section
          className={`vh-conversation phase-${phase}`}
          aria-label="बातचीत"
        >
          <div className="vh-status" role="status">
            {phaseLabels[phase]}
          </div>
          {!calling || phase === "paused" ? (
            <button
              className="vh-start"
              disabled={!caps || phase === "loading"}
              onClick={() => void start(false)}
            >
              <Mic size={30} />
              {hasCase ? "निजी जगह में बात जारी करें" : "बात शुरू करें"}
            </button>
          ) : (
            <div className="vh-orb" aria-label={phaseLabels[phase]}>
              <Mic size={43} />
              <i />
              <i />
              <i />
            </div>
          )}
          <div className="vh-caption" aria-live="polite">
            {caption ||
              "नमस्ते! घर के खर्च की मदद, खेती के लिए पैसे या कागज की परेशानी — अपनी बात कहिए।"}
          </div>
          {camera && (
            <div className="vh-camera">
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                aria-label="कागज का कैमरा"
              />
              <div className="vh-camera-frame" />
              <p>कागज सामने रखें · कहें “फोटो खींचो”</p>
              <button onClick={() => void turn("फोटो खींचो")}>
                <Camera size={22} /> फोटो लें
              </button>
              <button
                onClick={() => void turn("कैमरा बंद करो")}
                aria-label="कैमरा बंद करें"
              >
                <X />
              </button>
            </div>
          )}
          {preview && (
            <figure className="vh-preview">
              <img src={preview} alt="आपकी चुनी काल्पनिक तस्वीर, अभी फोन पर" />
              <figcaption>
                तस्वीर तैयार · “हाँ” बोलकर जाँच के लिए भेजें, या “फिर से लो”
              </figcaption>
            </figure>
          )}
          {file.current && !preview && (
            <p className="vh-file">
              <FileText /> काल्पनिक PDF तैयार है। भेजने की अनुमति पूछी जाएगी।
            </p>
          )}
          {uploadReady && (
            <button
              className="vh-upload"
              onClick={() => input.current?.click()}
            >
              <Upload /> फोटो या PDF चुनें{" "}
              <small>फोन की फाइलें खोलने के लिए एक बार दबाएँ</small>
            </button>
          )}
          <input
            ref={input}
            hidden
            aria-label="काल्पनिक फोटो या PDF"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                choosePreview(f);
                await turn("", "file_selected");
              }
              e.target.value = "";
            }}
          />
          {error && (
            <p className="vh-error" role="alert">
              {error}
            </p>
          )}
          {view && calling && (
            <div className="vh-controls">
              <button onClick={() => void turn("फिर से बताइए")}>
                <RotateCcw size={21} /> दोबारा सुनें
              </button>
              <button onClick={() => void turn("धीरे बोलिए")}>
                <Volume2 size={21} /> धीरे बोलें
              </button>
              <button onClick={() => void end()}>
                <Pause size={21} /> बात रोकें
              </button>
            </div>
          )}
        </section>
        {!view && (
          <p className="vh-permission">
            <ShieldCheck size={19} /> शुरू करने पर आपकी आवाज़ सरवम सेवा से समझी
            जाएगी। माइक्रोफोन की अनुमति फोन पूछेगा। असली पहचान या बैंक के कागज
            साझा न करें। {hasCase && "जारी करने से पिछला निजी डेमो खुलेगा।"}
          </p>
        )}
        <button
          className="vh-text-toggle"
          onClick={() => {
            if (!view) void start(true);
            else {
              setTextMode(!textMode);
              textOnly.current = !textMode;
            }
          }}
        >
          {textMode ? "लिखकर जवाब दें" : "बोलने में दिक्कत? लिखकर बात करें"}
        </button>
        {textMode && view && (
          <form
            className="vh-text"
            onSubmit={(e) => {
              e.preventDefault();
              const answer = text;
              setText("");
              void turn(answer);
            }}
          >
            <label className="sr-only" htmlFor="voice-text">
              अपना जवाब लिखें
            </label>
            <input
              id="voice-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="अपना काल्पनिक जवाब लिखें…"
            />
            <button aria-label="जवाब भेजें" disabled={!text.trim()}>
              <ArrowUp />
            </button>
          </form>
        )}
        {view?.receipts.at(-1) && (
          <aside className="vh-receipt">
            <CheckCircle2 />
            <div>
              <strong>डेमो का अगला कदम तैयार</strong>
              <p>{view.receipts.at(-1)!.reference}</p>
              <small>असली सरकारी आवेदन, मुलाकात या भुगतान नहीं हुआ।</small>
            </div>
          </aside>
        )}
        {details && (
          <aside className="vh-notes">
            यह अभ्यास के लिए बना ऐप है। कागज पढ़ना पहचान की सत्यता की जाँच नहीं
            है। भोजपुरी की गुणवत्ता का परीक्षण बाकी है; जवाब अभी हिंदी में
            मिलेंगे। कैमरा और फाइल चुनने के लिए फोन की अनुमति जरूरी है।
          </aside>
        )}
        <div className="vh-trust">
          <span>
            <Sprout size={19} /> एक सवाल, एक कदम
          </span>
          <span>
            <ShieldCheck size={19} /> अनुमति हर जरूरी काम से पहले
          </span>
        </div>
      </main>
      <footer className="vh-footer">
        <span>स्वतंत्र डेमो · सरकार या बैंक की सेवा नहीं</span>
        <button onClick={() => setDetails(!details)}>
          यह कैसे काम करता है?
        </button>
        <Link href="/details" onClick={() => stopDevices()}>
          विस्तृत दृश्य / सहायक के विकल्प
        </Link>
      </footer>
    </div>
  );
}
