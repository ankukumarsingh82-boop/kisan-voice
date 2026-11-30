"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  Sprout,
  Mic,
  MicOff,
  ArrowUp,
  Check,
  ShieldCheck,
  Headphones,
  FileCheck2,
  Landmark,
  Sun,
  Volume2,
  VolumeX,
  Pause,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  LockKeyhole,
  Plus,
  MessageCircle,
  CalendarDays,
  HelpCircle,
  Settings2,
  Leaf,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Download,
  Clock,
  MapPin,
  Square,
  Upload,
  Languages,
} from "lucide-react";
import { profiles, documents as fixtures } from "../../../data/fixtures";
import type { CaseData, Question, Slot, Scope } from "@/server/types";
type View = CaseData & {
  nextQuestion: Question | null;
  confirmation: {
    scope: Scope;
    prompt: string;
    promptId: string;
    promptHash: string;
    draftId: string;
    version: number;
    hash: string;
  } | null;
  slots: Slot[];
  rule: {
    version: string;
    reviewedOn: string;
    url: string;
    verification: string;
  } | null;
  provider: { voice: string; interpretation: string; ocr: string };
  message?: string;
};
const steps = [
  { label: "Tell us what you need", short: "Your story", icon: MessageCircle },
  { label: "Find a possible pathway", short: "Pathway", icon: Sprout },
  { label: "Check the paperwork", short: "Documents", icon: FileCheck2 },
  { label: "Review and take a step", short: "Next step", icon: CheckCircle2 },
];
const fmt = (s: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(s));
const labels: Record<string, string> = {
  name: "Fictional name",
  goal: "Purpose",
  state: "State",
  district: "District",
  village: "Village",
  land_access: "Land arrangement",
  crop: "Crop",
  season: "Season",
  land_area: "Area",
  land_unit: "Original unit",
  requested_amount: "Requested amount (₹)",
  purpose: "Use of funds",
  family_land: "Family landholding",
  existing_pm_kisan: "Existing registration",
  has_bank_account: "Account available",
  existing_kcc: "Existing KCC",
  proof_available: "Cultivation evidence",
};
const display = (v: unknown) =>
  v === null
    ? "Unknown"
    : v === true
      ? "Yes"
      : v === false
        ? "No"
        : String(v).replaceAll("_", " ");
function Landscape() {
  return (
    <svg
      className="landscape"
      viewBox="0 0 520 430"
      role="img"
      aria-label="Illustration of green farm fields at sunrise"
    >
      <defs>
        <clipPath id="farm-clip">
          <rect x="20" y="18" width="480" height="390" rx="200" />
        </clipPath>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#e5eddb" />
          <stop offset="1" stopColor="#f3e8b7" />
        </linearGradient>
      </defs>
      <g clipPath="url(#farm-clip)">
        <rect x="20" y="18" width="480" height="390" fill="url(#sky)" />
        <circle cx="357" cy="117" r="45" fill="#eabd65" />
        <path d="M0 250 Q130 130 290 238 T550 220 V450 H0" fill="#adc194" />
        <path d="M0 286 Q210 170 550 300 V450 H0" fill="#779566" />
        <path d="M0 362 Q240 217 550 290 V450 H0" fill="#436d43" />
        <path
          d="M50 450 Q193 290 507 286 M135 450 Q241 308 539 312 M247 450 Q337 340 550 346 M380 450 Q430 380 550 384"
          fill="none"
          stroke="#a2b67a"
          strokeWidth="14"
        />
        <path
          d="M-30 302 Q105 282 221 316 M-30 340 Q90 308 179 342"
          fill="none"
          stroke="#c4ce98"
          strokeWidth="12"
        />
        <path d="M172 241 v-51 h54 v51" fill="#f7f3df" />
        <path d="M164 193 l35-31 36 31" fill="#b77e50" />
        <rect x="193" y="213" width="14" height="28" rx="2" fill="#617256" />
        <path
          d="M114 264 v-77 M100 209 Q80 178 113 158 Q142 182 125 209 M120 233 Q151 202 160 223 Q162 244 120 247 M110 231 Q76 200 72 224 Q70 244 110 247"
          fill="#365c3c"
          stroke="#365c3c"
          strokeWidth="6"
        />
        <path
          d="M313 173 q10-12 20 0 M339 158 q10-12 20 0"
          stroke="#6d805a"
          strokeWidth="3"
          fill="none"
        />
      </g>
      <circle cx="62" cy="111" r="6" fill="#a3ba87" />
      <circle cx="469" cy="274" r="8" fill="#d5b565" />
      <path d="M462 61 v18 M453 70 h18" stroke="#8aa16d" strokeWidth="2" />
    </svg>
  );
}
export default function Home() {
  const [c, setC] = useState<View | null>(null),
    [hasCase, setHasCase] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [text, setText] = useState(""),
    [language, setLanguage] = useState("hi"),
    [keep, setKeep] = useState(true),
    [privacy, setPrivacy] = useState(true),
    [audioConsent, setAudioConsent] = useState(false),
    [sound, setSound] = useState(false),
    [voice, setVoice] = useState("Ready"),
    [operator, setOperator] = useState(false),
    [token, setToken] = useState(""),
    [operatorReady, setOperatorReady] = useState(false),
    [profile, setProfile] = useState("ANITA_ONLINE"),
    [selectedSlot, setSelectedSlot] = useState(""),
    [docConsent, setDocConsent] = useState(false),
    [tab, setTab] = useState("journey"),
    [mobileNav, setMobileNav] = useState(false),
    [visitConsent, setVisitConsent] = useState(false),
    [referralConsent, setReferralConsent] = useState(false),
    [recipient, setRecipient] = useState("Demo CSC helper"),
    [reason, setReason] = useState(
      "I was asked to come back tomorrow. No acknowledgement was provided.",
    ),
    [visitDate, setVisitDate] = useState(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
    ),
    [editKey, setEditKey] = useState("requested_amount"),
    [editValue, setEditValue] = useState(""),
    [correction, setCorrection] = useState(false),
    [showSources, setShowSources] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    audio = useRef<HTMLAudioElement | null>(null),
    generation = useRef(0),
    abort = useRef<AbortController | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    caseRef = useRef<View | null>(null),
    audioRef = useRef(false),
    soundRef = useRef(false),
    lastReply = useRef(""),
    idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  caseRef.current = c;
  audioRef.current = audioConsent;
  soundRef.current = sound;
  const stopPlayback = useCallback(() => {
    generation.current++;
    abort.current?.abort();
    audio.current?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setVoice("Ready");
  }, []);
  const api = useCallback(
    async (path: string, body?: unknown, extra?: Record<string, string>) => {
      const response = await fetch(`/api/${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers:
          body instanceof FormData
            ? extra
            : { "Content-Type": "application/json", ...extra },
        body:
          body === undefined
            ? undefined
            : body instanceof FormData
              ? body
              : JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 423 || response.status === 401) {
          setC(null);
          setHasCase(true);
          stopPlayback();
        }
        throw new Error(data.message || "Please try again.");
      }
      return data;
    },
    [stopPlayback],
  );
  useEffect(() => {
    api("session", {})
      .then((d) => {
        setHasCase(d.hasCase);
        setReady(true);
      })
      .catch((e) => {
        setError(e.message);
        setReady(true);
      });
    return () => {
      stopPlayback();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, [api, stopPlayback]);
  function prompt(v: View) {
    if (v.pending)
      return `आपने बताया: ${Object.entries(v.pending)
        .map(([k, x]) => `${labels[k] || k}: ${display(x)}`)
        .join(", ")}। क्या यह सही है?`;
    if (v.nextQuestion) return v.nextQuestion.hindi;
    if (v.confirmation) return v.confirmation.prompt;
    if (v.state === "document_review")
      return "कागज जाँचने के लिए केवल डेमो दस्तावेज़ चुनिए।";
    if (v.state === "simulated_submitted")
      return "डेमो आवेदन दर्ज हो गया है। यह असली पंजीकरण या मंजूरी नहीं है।";
    if (v.state === "visit_booked")
      return "डेमो समय तय हुआ है। यह असली बुकिंग नहीं है।";
    return (
      v.message || v.assessment?.reason || "कृपया अगले कदम की जानकारी देखिए।"
    );
  }
  async function say(message: string) {
    stopPlayback();
    lastReply.current = message;
    if (!soundRef.current || !audioRef.current) return;
    const gen = generation.current;
    setVoice("Speaking");
    const current = caseRef.current;
    try {
      if (current?.provider.voice === "openai") {
        const controller = new AbortController();
        abort.current = controller;
        const response = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            caseId: current.id,
            text: message,
            consent: true,
          }),
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const blob = await response.blob();
        if (gen !== generation.current) return;
        const url = URL.createObjectURL(blob);
        const player = new Audio(url);
        audio.current = player;
        player.onended = () => {
          URL.revokeObjectURL(url);
          if (gen === generation.current) setVoice("Ready");
        };
        player.onerror = () => {
          URL.revokeObjectURL(url);
          setVoice("Error");
        };
        await player.play();
      } else if ("speechSynthesis" in window) {
        const voices = speechSynthesis.getVoices(),
          hindi = voices.find((v) => v.lang.startsWith("hi"));
        if (!hindi) {
          setVoice("Ready");
          setNotice(
            "No Hindi browser voice is available. Captions and labelled sample replay remain available.",
          );
          return;
        }
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.voice = hindi;
        utterance.lang = "hi-IN";
        utterance.rate = 0.9;
        utterance.onend = () => {
          if (gen === generation.current) setVoice("Ready");
        };
        speechSynthesis.speak(utterance);
      } else {
        setVoice("Ready");
        setNotice(
          "Speech output is unavailable in this browser. Use captions.",
        );
      }
    } catch {
      if (gen === generation.current) {
        setVoice("Error");
        setNotice(
          "Audio is unavailable. The caption shows the complete response.",
        );
      }
    }
  }
  function accept(v: View) {
    setC(v);
    setHasCase(true);
    setNotice(v.message || "");
    setSelectedSlot("");
    caseRef.current = v;
    void say(prompt(v));
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function act(action: string, body: Record<string, unknown> = {}) {
    if (!c) return;
    await run(async () => {
      const v = await api(
        `cases/${c.id}/${action}`,
        {
          requestId: crypto.randomUUID(),
          expectedRevision: c.revision,
          ...body,
        },
        { "x-demo-token": token },
      );
      if (v.deleted) {
        setC(null);
        setHasCase(false);
      } else accept(v);
    });
  }
  async function start(chosen = profile, fixture = false) {
    await run(async () => {
      if (
        hasCase &&
        !window.confirm(
          "Start a new fictional case? Existing submission permissions will be revoked.",
        )
      )
        return;
      const v = await api(
        "cases",
        {
          profile: chosen,
          language,
          consent: true,
          keepCase: keep,
          replace: hasCase,
          fixture,
        },
        { "x-demo-token": token },
      );
      if (audioConsent && v.provider.voice === "openai") {
        try {
          const permission = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          permission.getTracks().forEach((track) => track.stop());
        } catch {
          setNotice(
            "Microphone access was declined. Text and sample answers remain available.",
          );
        }
      }
      accept(v);
      setTab("journey");
      setOperator(false);
      setMobileNav(false);
    });
  }
  async function send(value = text, sample = false, source = "text") {
    if (!value.trim() && !sample) return;
    stopPlayback();
    setText("");
    await act("turns", {
      text: value || "Sample answer",
      sample,
      source,
      ...(c?.confirmation ? { context: c.confirmation } : {}),
      correction,
    });
  }
  async function finalConfirm() {
    if (!c?.confirmation) return;
    const context = c.confirmation;
    await run(async () => {
      let v = await api(`cases/${c.id}/confirmations`, {
        requestId: crypto.randomUUID(),
        expectedRevision: c.revision,
        ...context,
        affirmative: true,
        eventId: crypto.randomUUID(),
      });
      if (context.scope === "submit_now") {
        v = await api(`cases/${c.id}/submit`, {
          requestId: crypto.randomUUID(),
          expectedRevision: v.revision,
          hash: v.drafts.at(-1).hash,
          idempotencyKey: `${v.drafts.at(-1).id}-send-${v.attempts.length}`,
        });
      }
      accept(v);
    });
  }
  async function microphone() {
    if (voice === "Listening") {
      recorder.current?.stop();
      return;
    }
    stopPlayback();
    if (!audioConsent) {
      setError(
        "First permit audio processing below. Use only fictional examples.",
      );
      return;
    }
    if (c?.provider.voice !== "openai") {
      setError(
        "Live transcription is not configured. Use a sample answer or text, or configure the server speech provider.",
      );
      return;
    }
    try {
      const active = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      stream.current = active;
      const rec = new MediaRecorder(active);
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      const gen = generation.current;
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        if (timer.current) clearTimeout(timer.current);
        active.getTracks().forEach((t) => t.stop());
        if (gen !== generation.current) return;
        setVoice("Thinking");
        const current = caseRef.current;
        if (!current) return;
        const data = new FormData();
        data.set(
          "audio",
          new File(chunks, "turn.webm", { type: rec.mimeType.split(";")[0] }),
        );
        data.set("caseId", current.id);
        data.set("consent", "true");
        data.set("synthetic", "true");
        data.set("language", language);
        try {
          const response = await api("transcribe", data);
          if (gen !== generation.current) return;
          setVoice("Ready");
          setText(response.text);
          await send(response.text, false, "voice");
        } catch (e) {
          setVoice("Error");
          setError((e as Error).message);
        }
      };
      rec.start();
      setVoice("Listening");
      timer.current = setTimeout(
        () => rec.state === "recording" && rec.stop(),
        60000,
      );
    } catch {
      setVoice("Error");
      setError(
        "Microphone access is unavailable. You can continue with sample answers or text.",
      );
    }
  }
  function stopAll() {
    stopPlayback();
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
  }
  async function lock() {
    stopAll();
    await run(async () => {
      await api("session/lock", {});
      setC(null);
      setHasCase(true);
      setTab("journey");
    });
  }
  useEffect(() => {
    if (!c) return;
    const reset = () => {
      if (idle.current) clearTimeout(idle.current);
      idle.current = setTimeout(() => {
        stopAll();
        void api("session/lock", {}).finally(() => {
          setC(null);
          setHasCase(true);
        });
      }, 600000);
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      if (idle.current) clearTimeout(idle.current);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    }; /* callbacks use latest caseRef */
  }, [c?.id, api]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stopAll();
    };
    const leave = () => {
      stopAll();
      if (caseRef.current)
        navigator.sendBeacon(
          "/api/session/lock",
          new Blob(["{}"], { type: "application/json" }),
        );
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  useEffect(() => {
    if (!operator && !showSources) return;
    const previous = document.activeElement as HTMLElement | null;
    const modal = document.querySelector<HTMLElement>(".modal");
    const get = () =>
      Array.from(
        modal?.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], textarea",
        ) || [],
      );
    get()[0]?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOperator(false);
        setShowSources(false);
      }
      if (event.key === "Tab") {
        const all = get(),
          first = all[0],
          last = all.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [operator, showSources]);
  const step = !c
    ? 0
    : c.state === "intake"
      ? 0
      : ["screening", "no_match", "human_help"].includes(c.state)
        ? 1
        : c.state === "document_review"
          ? 2
          : 3;
  const draft = c?.drafts.at(-1),
    unresolved = c?.issues.filter((i) => !i.resolved) || [];
  const onFile = async (file: File | undefined) => {
    if (!file || !c) return;
    await run(async () => {
      const data = new FormData();
      data.set("file", file);
      data.set("synthetic", "true");
      data.set("consent", String(docConsent));
      data.set("requestId", crypto.randomUUID());
      data.set("expectedRevision", String(c.revision));
      accept(await api(`cases/${c.id}/documents`, data));
    });
  };
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <a className="brand" href="/" aria-label="Kisan Voice home">
          <span className="brand-mark">
            <Sprout size={25} />
          </span>
          <span>
            Kisan<span className="brand-light">Voice</span>
            <small>A little help. A clearer path.</small>
          </span>
        </a>
        <div className="workspace-label">YOUR COMPANION</div>
        <nav aria-label="Main navigation">
          <button
            className={tab === "journey" ? "nav-item active" : "nav-item"}
            onClick={() => {
              setTab("journey");
              setMobileNav(false);
            }}
          >
            <MessageCircle size={20} />
            Your conversation<span className="nav-count">{c ? "1" : "0"}</span>
          </button>
          <button
            className={tab === "timeline" ? "nav-item active" : "nav-item"}
            onClick={() => {
              setTab("timeline");
              setMobileNav(false);
            }}
          >
            <Clock size={20} />
            Case timeline
          </button>
          <button className="nav-item" onClick={() => setShowSources(true)}>
            <FileText size={20} />
            Scheme sources
          </button>
        </nav>
        <div className="sidebar-journey">
          <div className="workspace-label">A STEP AT A TIME</div>
          {steps.map((s, i) => (
            <div
              className={`journey-step ${step === i ? "current" : ""} ${step > i ? "complete" : ""}`}
              key={s.short}
            >
              <span className="step-circle">
                {step > i ? <Check size={14} /> : <s.icon size={16} />}
              </span>
              <span>{s.short}</span>
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="help-box">
            <Headphones size={22} />
            <h3>Help at your pace</h3>
            <p>You can ask again, take a pause, or get a helper’s next step.</p>
            <button
              onClick={() =>
                c
                  ? act("help")
                  : setNotice(
                      "Start a fictional conversation. You can request human assistance at any point.",
                    )
              }
              disabled={busy}
            >
              Get assistance <ChevronRight size={16} />
            </button>
          </div>
          <button
            className="operator-toggle"
            onClick={() => {
              setOperator(true);
              setMobileNav(false);
            }}
          >
            <Settings2 size={16} /> Demo controls
          </button>
          <p className="independent">
            An independent prototype.
            <br />
            Not a government or bank service.
          </p>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileNav(!mobileNav)}
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb">
              Your companion <ChevronRight size={14} />
              <strong>
                {tab === "timeline" ? "Case timeline" : "Conversation"}
              </strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="demo-tag">
              <span /> DEMO MODE
            </span>
            <label className="language-select">
              <Languages size={17} />
              <select
                aria-label="Conversation language"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  if (c) act("preferences", { language: e.target.value });
                }}
              >
                <option value="hi">हिन्दी</option>
                <option value="bho">Bhojpuri preference · Hindi replies</option>
                <option value="mai">Maithili preference · Hindi replies</option>
              </select>
              <ChevronDown size={14} />
            </label>
            {c && (
              <button
                className="icon-button"
                aria-label="Lock this private case"
                onClick={lock}
              >
                <LockKeyhole size={18} />
              </button>
            )}
          </div>
        </header>
        <main id="main-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <Sun size={15} /> HERE TO LISTEN. HERE TO HELP.
              </div>
              <h1>
                {c
                  ? `Let’s take the next step${tab === "timeline" ? " together." : "."}`
                  : "A clearer path starts with you."}
              </h1>
              <p>
                {c
                  ? "Your story stays at the heart of every step."
                  : "Support for your farm, in your own words."}
              </p>
            </div>
            {c && (
              <button
                className="subtle-button"
                onClick={() => {
                  stopAll();
                  setC(null);
                  setTab("journey");
                }}
              >
                <Plus size={17} /> New conversation
              </button>
            )}
          </div>
          {error && (
            <div className="alert error" role="alert">
              <AlertTriangle size={20} />
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={17} />
              </button>
            </div>
          )}
          {notice && (
            <div className="alert info" role="status">
              <MessageCircle size={18} />
              <span>{notice}</span>
              <button
                aria-label="Dismiss message"
                onClick={() => setNotice("")}
              >
                <X size={17} />
              </button>
            </div>
          )}
          {!c ? (
            <>
              <section className="welcome-hero">
                <div className="hero-copy">
                  <div className="pill">
                    <Leaf size={14} /> Made for the people who grow
                  </div>
                  <h2>
                    Your voice.
                    <br />
                    <span>Your next step.</span>
                  </h2>
                  <p lang="hi" className="hero-hindi">
                    बात आपकी, साथ हमारा।
                  </p>
                  <p className="hero-description">
                    Tell us what you need. We’ll help you explore support, check
                    your paperwork, and prepare for what comes next.
                  </p>
                  <button
                    className="primary hero-start"
                    onClick={() => start()}
                    disabled={busy || !ready || !privacy}
                  >
                    <Mic size={21} /> Start a conversation
                  </button>
                  <p className="micro-copy">
                    Hindi first · No typing needed with configured speech
                  </p>
                </div>
                <div className="hero-art">
                  <Landscape />
                  <div className="art-caption">
                    <span>
                      <Sprout size={18} />
                    </span>
                    <div>
                      A little support can go a long way.
                      <small>One question. One clear step at a time.</small>
                    </div>
                  </div>
                </div>
              </section>
              <div className="privacy-options">
                <label>
                  <input
                    type="checkbox"
                    checked={privacy}
                    onChange={(e) => setPrivacy(e.target.checked)}
                  />{" "}
                  I’m safe to continue with fictional demo information.
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={keep}
                    onChange={(e) => setKeep(e.target.checked)}
                  />{" "}
                  Keep my demo case for private resume (up to 24 hours).
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={audioConsent}
                    onChange={(e) => {
                      setAudioConsent(e.target.checked);
                      setSound(e.target.checked);
                    }}
                  />{" "}
                  Permit fictional audio processing and spoken guidance (OpenAI
                  when configured).
                </label>
              </div>
              {hasCase && (
                <section className="resume-panel">
                  <LockKeyhole size={23} />
                  <div>
                    <h3>Returning to a demo?</h3>
                    <p>
                      Choose your fictional profile before revealing the saved
                      case. This is a demo privacy gate, not identity
                      verification.
                    </p>
                    <div className="inline-controls">
                      <select
                        aria-label="Fictional profile to resume"
                        value={profile}
                        onChange={(e) => setProfile(e.target.value)}
                      >
                        {Object.entries(profiles).map(([key, p]) => (
                          <option key={key} value={key}>
                            {p.alias} · {p.description}
                          </option>
                        ))}
                      </select>
                      <button
                        className="secondary"
                        disabled={busy || !privacy}
                        onClick={() =>
                          run(async () => {
                            accept(
                              await api("session/resume", {
                                private: true,
                                profile,
                              }),
                            );
                          })
                        }
                      >
                        Resume privately
                      </button>
                      <button
                        className="subtle-button"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            if (
                              !window.confirm(
                                "Clear all fictional data in this browser session?",
                              )
                            )
                              return;
                            await api("session/clear", {});
                            await api("session", {});
                            setHasCase(false);
                          })
                        }
                      >
                        Clear session
                      </button>
                    </div>
                  </div>
                </section>
              )}
              <section className="pathways">
                <div className="section-heading">
                  <h2>Whatever the need, let’s find a way.</h2>
                  <span>Small steps. Practical help.</span>
                </div>
                <div className="pathway-grid">
                  <article className="pathway-card">
                    <span className="card-icon">
                      <Sprout size={24} />
                    </span>
                    <h3>Explore farm support</h3>
                    <p>
                      Understand a possible PM-KISAN pathway and prepare a
                      registration draft.
                    </p>
                    <span className="card-foot">
                      Income support <ChevronRight size={16} />
                    </span>
                  </article>
                  <article className="pathway-card">
                    <span className="card-icon gold">
                      <Landmark size={24} />
                    </span>
                    <h3>Prepare for crop credit</h3>
                    <p>
                      Explore KCC, check your documents, and plan an assisted
                      next step.
                    </p>
                    <span className="card-foot">
                      Seasonal farming needs <ChevronRight size={16} />
                    </span>
                  </article>
                  <article className="pathway-card">
                    <span className="card-icon blue">
                      <Headphones size={24} />
                    </span>
                    <h3>Get help moving forward</h3>
                    <p>
                      A visit didn’t go as expected? Prepare a factual request
                      for clarity.
                    </p>
                    <span className="card-foot">
                      Patient follow-up <ChevronRight size={16} />
                    </span>
                  </article>
                </div>
              </section>
              <div className="trust-strip">
                <span>
                  <ShieldCheck size={18} /> Your permission, at every step
                </span>
                <span>
                  <Volume2 size={18} /> Simple words. A patient listener.
                </span>
                <span>
                  <FileCheck2 size={18} /> Clear paperwork. Clear next steps.
                </span>
              </div>
            </>
          ) : tab === "timeline" ? (
            <section className="panel">
              <div className="panel-heading">
                <Clock />
                <div>
                  <h2>Your case, a step at a time</h2>
                  <p>Only this private fictional case is shown.</p>
                </div>
              </div>
              {c.events.length ? (
                c.events.map((e) => (
                  <div className="timeline-item" key={e.id}>
                    <span className="timeline-dot" />
                    <div>
                      <strong>{e.kind.replaceAll("_", " ")}</strong>
                      <p>{e.detail}</p>
                      <small>
                        {fmt(e.at)} · Revision {e.revision}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p>Your timeline will appear as you confirm answers.</p>
              )}
            </section>
          ) : (
            <div className="conversation-layout">
              <div className="conversation-main">
                <div className="case-strip">
                  <span className="avatar">{c.alias.charAt(0)}</span>
                  <div>
                    <strong>{c.alias}</strong>
                    <small>Fictional profile · Private demo case</small>
                  </div>
                  <span className="case-state">
                    {c.state.replaceAll("_", " ")}
                  </span>
                </div>
                <div className="progress-row">
                  {steps.map((s, i) => (
                    <div key={s.short} className={step >= i ? "done" : ""}>
                      <span>{step > i ? <Check size={12} /> : i + 1}</span>
                      {s.short}
                    </div>
                  ))}
                </div>
                <section className="panel conversation-panel">
                  <div className="assistant-label">
                    <span className="mini-brand">
                      <Sprout size={18} />
                    </span>{" "}
                    KISAN VOICE <span>Here with you</span>
                  </div>
                  {c.pending && c.state !== "intake" && (
                    <div className="pending-correction">
                      <h3>Check this correction · क्या यह सही है?</h3>
                      <dl className="fact-review">
                        {Object.entries(c.pending).map(([key, value]) => (
                          <div key={key}>
                            <dt>{labels[key] || key}</dt>
                            <dd>{display(value)}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="button-row">
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() => act("pending", { confirmed: true })}
                        >
                          Yes, save this correction
                        </button>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => act("pending", { confirmed: false })}
                        >
                          No, keep the previous facts
                        </button>
                      </div>
                    </div>
                  )}
                  {c.state === "intake" ? (
                    <>
                      <h2 lang="hi">
                        {c.pending
                          ? "क्या यह जानकारी सही है?"
                          : c.nextQuestion?.hindi ||
                            "जानकारी पूरी है। अब रास्ता देखें।"}
                      </h2>
                      <p className="question-english">
                        {c.pending
                          ? "Please check what I heard before we save it."
                          : c.nextQuestion?.title ||
                            "Your answers are ready for preliminary screening."}
                      </p>
                      {c.pending ? (
                        <>
                          <dl className="fact-review">
                            {Object.entries(c.pending).map(([k, v]) => (
                              <div key={k}>
                                <dt>{labels[k] || k.replaceAll("_", " ")}</dt>
                                <dd>{display(v)}</dd>
                              </div>
                            ))}
                          </dl>
                          <div className="button-row">
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() =>
                                act("pending", { confirmed: true, correction })
                              }
                            >
                              <Check size={18} /> Yes, that’s correct
                            </button>
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                act("pending", { confirmed: false })
                              }
                            >
                              No, let me correct it
                            </button>
                          </div>
                        </>
                      ) : c.nextQuestion ? (
                        <>
                          <div className="choice-row">
                            {c.nextQuestion.choices?.map((choice) => (
                              <button
                                className="choice"
                                key={String(choice.value)}
                                disabled={busy}
                                onClick={() =>
                                  act("facts", {
                                    fields: {
                                      [c.nextQuestion!.key]:
                                        choice.value === "unknown"
                                          ? null
                                          : choice.value,
                                    },
                                  })
                                }
                              >
                                {choice.label}
                              </button>
                            ))}
                          </div>
                          <button
                            className="sample-button"
                            disabled={busy}
                            onClick={() => send("Sample answer", true)}
                          >
                            <RotateCcw size={16} /> Use fictional sample answer:{" "}
                            <strong>{display(c.nextQuestion.sample)}</strong>
                          </button>
                        </>
                      ) : (
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() => act("assess")}
                        >
                          <Sprout size={19} /> Find a possible pathway
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {c.assessment && (
                        <div
                          className={`assessment ${c.assessment.result === "POTENTIAL_MATCH" ? "match" : ""}`}
                        >
                          <span className="assessment-icon">
                            {c.assessment.result === "POTENTIAL_MATCH" ? (
                              <Sprout size={23} />
                            ) : (
                              <HelpCircle size={23} />
                            )}
                          </span>
                          <div>
                            <small>
                              {c.assessment.result.replaceAll("_", " ")}
                            </small>
                            <h2>
                              {c.assessment.scheme === "PM-KISAN"
                                ? "PM-KISAN · Income support"
                                : "Kisan Credit Card · Crop credit"}
                            </h2>
                            <p>{c.assessment.reason}</p>
                          </div>
                        </div>
                      )}
                      {unresolved.length > 0 && (
                        <div className="issue-box">
                          <AlertTriangle size={21} />
                          <div>
                            <strong>
                              Let’s check this before going further
                            </strong>
                            {unresolved.map((i) => (
                              <p key={i.id}>{i.description}</p>
                            ))}
                            <small>
                              Not ready for final submission. Document
                              assistance remains available.
                            </small>
                          </div>
                        </div>
                      )}
                      {c.state === "document_review" && (
                        <>
                          <div className="section-heading">
                            <h3>Check your paperwork</h3>
                            <span>Step 3 of 4</span>
                          </div>
                          <p>
                            Only synthetic samples. Extraction is a fixture
                            lookup, not OCR or official verification.
                          </p>
                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={docConsent}
                              onChange={(e) => setDocConsent(e.target.checked)}
                            />{" "}
                            I permit checking these synthetic documents.
                          </label>
                          <div className="document-grid">
                            {[
                              ...profiles[c.profile].documents,
                              ...(c.profile === "RAM_KCC_MISMATCH"
                                ? ["RAM_LAND_CORRECTED"]
                                : []),
                            ].map((id) => (
                              <button
                                key={id}
                                className={`document-card ${c.documents.some((d) => d.fixture === id) ? "loaded" : ""}`}
                                disabled={busy || !docConsent}
                                onClick={() =>
                                  act("documents", {
                                    fixture: id,
                                    consent: docConsent,
                                  })
                                }
                              >
                                <img
                                  src={`/fixtures/${id}.png`}
                                  alt={`Synthetic ${fixtures[id].type.replaceAll("_", " ")}`}
                                  width={180}
                                  height={128}
                                />
                                <span>
                                  {id.includes("CORRECTED")
                                    ? "Replacement land sample"
                                    : fixtures[id].type
                                        .replace("DEMO_", "")
                                        .replaceAll("_", " ")
                                        .toLowerCase()}
                                </span>
                                <small>
                                  {c.documents.some((d) => d.fixture === id)
                                    ? "Checked · fixture extraction"
                                    : "Select synthetic sample"}
                                </small>
                              </button>
                            ))}
                          </div>
                          <label
                            className={`upload-control ${!docConsent ? "disabled" : ""}`}
                          >
                            <Upload size={18} /> Upload a provided sample image
                            <input
                              aria-label="Upload synthetic sample image"
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={busy || !docConsent}
                              onChange={(e) => onFile(e.target.files?.[0])}
                            />
                          </label>
                          <small className="field-hint">
                            5 MB maximum. Arbitrary images are discarded with an
                            assistance option.
                          </small>
                          <div className="button-row">
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() => act("drafts")}
                            >
                              <FileText size={18} /> Prepare{" "}
                              {unresolved.length ? "provisional " : ""}draft
                            </button>
                            <button
                              className="subtle-button"
                              disabled={busy}
                              onClick={() => act("help")}
                            >
                              No camera or papers? Get help
                            </button>
                          </div>
                        </>
                      )}
                      {c.state === "draft_review" && draft && (
                        <>
                          <div className="section-heading">
                            <h3>Review draft {draft.version}</h3>
                            <span className="tag">
                              {draft.provisional
                                ? "Provisional · review needed"
                                : "Prepared for review"}
                            </span>
                          </div>
                          <p>
                            Nothing has been sent. Review the facts and correct
                            anything that is wrong.
                          </p>
                          <dl className="fact-review">
                            {Object.entries(draft.content)
                              .filter(([key]) => labels[key])
                              .map(([key, value]) => (
                                <div key={key}>
                                  <dt>{labels[key]}</dt>
                                  <dd>{display(value)}</dd>
                                </div>
                              ))}
                          </dl>
                          <details className="edit-details">
                            <summary>Correct a draft fact</summary>
                            <div className="edit-form">
                              <select
                                aria-label="Fact to correct"
                                value={editKey}
                                onChange={(e) => setEditKey(e.target.value)}
                              >
                                {Object.keys(draft.content)
                                  .filter((k) => labels[k])
                                  .map((k) => (
                                    <option value={k} key={k}>
                                      {labels[k]}
                                    </option>
                                  ))}
                              </select>
                              <input
                                aria-label="Corrected value"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                placeholder="Confirmed fictional value"
                              />
                              <button
                                className="secondary"
                                disabled={busy || !editValue}
                                onClick={() => {
                                  setCorrection(true);
                                  act("facts", {
                                    confirmed: true,
                                    fields: {
                                      [editKey]: [
                                        "requested_amount",
                                        "land_area",
                                      ].includes(editKey)
                                        ? Number(editValue)
                                        : ["true", "false"].includes(editValue)
                                          ? editValue === "true"
                                          : editValue,
                                    },
                                  });
                                }}
                              >
                                Confirm correction
                              </button>
                            </div>
                            <p>
                              Changes revoke all submission permissions.
                              Document discrepancies require replacement
                              evidence.
                            </p>
                          </details>
                          <div className="button-row">
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() => act("route")}
                            >
                              {draft.route === "online"
                                ? "Review submission permissions"
                                : "Plan an assisted visit"}
                            </button>
                            <button
                              className="secondary"
                              onClick={() => window.print()}
                            >
                              <Download size={17} /> Print packet
                            </button>
                          </div>
                        </>
                      )}
                      {c.state === "awaiting_confirmations" && (
                        <>
                          <div className="confirmation-progress">
                            {[
                              "Check details",
                              "Sharing & declarations",
                              "Send demo",
                            ].map((s, i) => (
                              <span
                                key={s}
                                className={
                                  c.consents.some(
                                    (con) =>
                                      con.status === "approved" &&
                                      con.scope ===
                                        [
                                          "review_details",
                                          "share_and_declarations",
                                          "submit_now",
                                        ][i],
                                  )
                                    ? "approved"
                                    : ""
                                }
                              >
                                <span>{i + 1}</span>
                                {s}
                              </span>
                            ))}
                          </div>
                          {c.confirmation ? (
                            <>
                              <h3>
                                Permission{" "}
                                {[
                                  "review_details",
                                  "share_and_declarations",
                                  "submit_now",
                                ].indexOf(c.confirmation.scope) + 1}{" "}
                                of 3
                              </h3>
                              <p className="consent-prompt">
                                {c.confirmation.prompt}
                              </p>
                              <p className="field-hint">
                                Draft {draft?.version} · Your answer applies
                                only to this step.
                              </p>
                              <div className="button-row">
                                <button
                                  className="primary"
                                  disabled={busy}
                                  onClick={finalConfirm}
                                >
                                  <Check size={18} />
                                  {c.confirmation.scope === "submit_now"
                                    ? "Yes, send this demo"
                                    : "Yes, I confirm this step"}
                                </button>
                                <button
                                  className="secondary"
                                  disabled={busy}
                                  onClick={() => send("नहीं")}
                                >
                                  No, return to review
                                </button>
                              </div>
                            </>
                          ) : (
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() =>
                                act("submit", {
                                  hash: draft?.hash,
                                  idempotencyKey: `${draft?.id}-send-${c.attempts.length}`,
                                })
                              }
                            >
                              Send confirmed demo
                            </button>
                          )}
                        </>
                      )}
                      {c.state === "offline_visit" && (
                        <>
                          <h3>A visit with a clear purpose</h3>
                          <p>
                            These centres, distances, and available times are
                            fictional.{" "}
                            {unresolved.length
                              ? "Choose document assistance or an enquiry; this file is not submission-ready."
                              : ""}
                          </p>
                          <div className="slot-grid">
                            {c.slots.map((s) => (
                              <button
                                className={`slot ${selectedSlot === s.id ? "selected" : ""}`}
                                key={s.id}
                                onClick={() => setSelectedSlot(s.id)}
                              >
                                <span>
                                  <MapPin size={17} />
                                  {s.location}
                                </span>
                                <strong>{fmt(s.date)}</strong>
                                <small>
                                  {s.service} · {s.distance}
                                </small>
                              </button>
                            ))}
                          </div>
                          {selectedSlot && (
                            <div className="booking-review">
                              <p>
                                Confirm{" "}
                                <strong>
                                  {fmt(
                                    c.slots.find((s) => s.id === selectedSlot)!
                                      .date,
                                  )}
                                </strong>{" "}
                                at{" "}
                                <strong>
                                  {
                                    c.slots.find((s) => s.id === selectedSlot)!
                                      .location
                                  }
                                </strong>{" "}
                                for{" "}
                                <strong>
                                  {c.slots
                                    .find((s) => s.id === selectedSlot)!
                                    .service.toLowerCase()}
                                </strong>
                                .
                              </p>
                              <button
                                className="primary"
                                disabled={busy}
                                onClick={() =>
                                  act("visits", {
                                    slotId: selectedSlot,
                                    consent: true,
                                  })
                                }
                              >
                                <CalendarDays size={18} /> Confirm simulated
                                appointment
                              </button>
                            </div>
                          )}
                        </>
                      )}
                      {c.state === "submit_unknown" && (
                        <div className="issue-box">
                          <Clock />
                          <div>
                            <h3>We’re checking this attempt.</h3>
                            <p>
                              The simulator may have received it. We’ll check
                              the same attempt rather than sending it again.
                            </p>
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                act(`attempts/${c.attempts.at(-1)!.id}`)
                              }
                            >
                              Check this attempt
                            </button>
                          </div>
                        </div>
                      )}
                      {c.state === "route_ready" && (
                        <>
                          <h3>
                            The simulator did not complete the submission.
                          </h3>
                          <p>
                            Your draft is retained. Review and grant final
                            permission again before retrying.
                          </p>
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={() => act("retry")}
                          >
                            Review retry permission
                          </button>
                        </>
                      )}
                      {c.receipts.map((r) => (
                        <div className="receipt" key={r.reference}>
                          <span className="receipt-check">
                            <CheckCircle2 size={26} />
                          </span>
                          <div>
                            <small>{r.status}</small>
                            <h3>
                              {r.type === "submission"
                                ? "A demo receipt, and a clear next step."
                                : r.type === "visit"
                                  ? "Your practice visit is planned."
                                  : "Your helper request is prepared."}
                            </h3>
                            <code>{r.reference}</code>
                            <p>{r.nextStep}</p>
                            <small>
                              {fmt(r.createdAt)}
                              {r.draftVersion
                                ? ` · Draft ${r.draftVersion}`
                                : ""}
                            </small>
                          </div>
                        </div>
                      ))}
                      {c.state === "visit_booked" && (
                        <>
                          <div className="visit-summary">
                            <CalendarDays size={23} />
                            <div>
                              <strong>{fmt(c.visits.at(-1)!.slot.date)}</strong>
                              <p>
                                {c.visits.at(-1)!.slot.location} ·{" "}
                                {c.visits.at(-1)!.purpose}
                              </p>
                              <p>
                                Checklist: synthetic identity, available
                                cultivation/land evidence, crop and area,
                                requested amount, originals for authorised
                                review.
                              </p>
                              {unresolved.length > 0 && (
                                <strong>
                                  Unresolved discrepancy stays in the packet.
                                </strong>
                              )}
                            </div>
                          </div>
                          <div className="button-row">
                            <button
                              className="secondary"
                              onClick={() => window.print()}
                            >
                              <Download size={17} /> Print checklist
                            </button>
                            <button
                              className="subtle-button"
                              disabled={busy}
                              onClick={() =>
                                act("visits/cancel", {
                                  visitId: c.visits.at(-1)!.id,
                                  consent: true,
                                })
                              }
                            >
                              Cancel / reschedule demo
                            </button>
                          </div>
                        </>
                      )}
                      {["visit_booked", "post_visit"].includes(c.state) ||
                      (c.profile === "RETURN_VISIT" &&
                        c.state === "human_help") ? (
                        <div className="visit-report">
                          <h3>How did the visit go?</h3>
                          <p>
                            Only what you report is recorded. Nothing is shared
                            without a separate permission.
                          </p>
                          <div className="report-fields">
                            <label>
                              Visit date
                              <input
                                aria-label="Visit date"
                                type="date"
                                value={visitDate}
                                onChange={(e) => setVisitDate(e.target.value)}
                              />
                            </label>
                            <label>
                              Your fictional visit outcome
                              <textarea
                                aria-label="Visit outcome"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                              />
                            </label>
                          </div>
                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={visitConsent}
                              onChange={(e) =>
                                setVisitConsent(e.target.checked)
                              }
                            />{" "}
                            I confirm this report and permit saving it in this
                            demo case.
                          </label>
                          <button
                            className="secondary"
                            disabled={busy || !visitConsent}
                            onClick={() =>
                              act("visit-reports", {
                                consent: visitConsent,
                                confirmed: true,
                                date: visitDate,
                                branch:
                                  c.visits.at(-1)?.slot.location ||
                                  "Green Fields Bank (Demo Branch)",
                                reason,
                                documents: "Not specified",
                                acknowledgement: false,
                                urgency: "Sowing preparation",
                              })
                            }
                          >
                            Save my factual report
                          </button>
                        </div>
                      ) : null}
                      {c.clarificationDraft && (
                        <div className="clarification">
                          <h3>A polite request for clarity</h3>
                          <p>{c.clarificationDraft}</p>
                        </div>
                      )}
                      {["human_help", "no_match", "post_visit"].includes(
                        c.state,
                      ) && (
                        <div className="referral">
                          <h3>Would a helper be useful?</h3>
                          <p>
                            A fictional helper can review the next step. You may
                            also stop here. No complaint is automatically filed.
                          </p>
                          <label className="field-label">
                            Fictional recipient
                            <select
                              value={recipient}
                              onChange={(e) => setRecipient(e.target.value)}
                            >
                              <option>Demo CSC helper</option>
                              <option>Demo bank customer-care reviewer</option>
                              <option>Demo group-assistance helper</option>
                            </select>
                          </label>
                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={referralConsent}
                              onChange={(e) =>
                                setReferralConsent(e.target.checked)
                              }
                            />{" "}
                            Share only this case’s relevant summary with this
                            local demo recipient.
                          </label>
                          <button
                            className="primary"
                            disabled={busy || !referralConsent}
                            onClick={() =>
                              act("referrals", {
                                recipient,
                                consent: referralConsent,
                              })
                            }
                          >
                            <Headphones size={18} /> Prepare mock helper request
                          </button>
                        </div>
                      )}
                      {c.state === "paused" && (
                        <>
                          <h3>Take your time.</h3>
                          <p>
                            Your last confirmed step is saved. Submission
                            permissions must be reviewed again.
                          </p>
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={() => act("resume")}
                          >
                            Resume privately
                          </button>
                        </>
                      )}
                      {c.state === "cancelled" && (
                        <>
                          <h3>This conversation is cancelled.</h3>
                          <p>
                            No new action will be taken. Start a new fictional
                            case when you’re ready.
                          </p>
                        </>
                      )}
                    </>
                  )}
                  <div className="conversation-caption" aria-live="polite">
                    <Volume2 size={17} />
                    <span>
                      {c.pending
                        ? "Your proposed answer is waiting for confirmation."
                        : c.nextQuestion?.hindi ||
                          c.confirmation?.prompt ||
                          "One step at a time. You stay in control."}
                    </span>
                  </div>
                </section>
                <div className="demo-disclaimer">
                  <ShieldCheck size={17} />
                  <span>
                    Demonstration only. No real applications, appointments,
                    payments, or messages.
                  </span>
                </div>
              </div>
              <aside className="context-rail">
                <section className="context-card">
                  <span className="card-icon">
                    <Leaf size={22} />
                  </span>
                  <h3>You’re in control.</h3>
                  <p>
                    We ask, you decide. You can correct an answer, repeat a
                    question, or pause whenever you need.
                  </p>
                  <div className="context-divider" />
                  <span className="small-label">YOUR NEXT STEP</span>
                  <p>{steps[step].label}</p>
                  <span className="soft-tag">
                    {c.provider.voice === "fixture"
                      ? "Sample / text mode"
                      : "Live provider configured"}
                  </span>
                </section>
                <section className="context-card simple">
                  <ShieldCheck size={23} />
                  <h3>Keep it fictional.</h3>
                  <p>
                    Never share a real Aadhaar, account number, PIN, password or
                    OTP.
                  </p>
                  <button
                    className="text-button"
                    onClick={() => setShowSources(true)}
                  >
                    How guidance is sourced
                  </button>
                </section>
                {c.documents.length > 0 && (
                  <section className="context-card simple">
                    <h3>Document checklist</h3>
                    {c.documents.map((d) => (
                      <div className="checklist-item" key={d.id}>
                        {d.quality === "clear" ? (
                          <Check size={16} />
                        ) : (
                          <AlertTriangle size={16} />
                        )}
                        <span>
                          {d.type
                            .replace("DEMO_", "")
                            .replaceAll("_", " ")
                            .toLowerCase()}
                        </span>
                      </div>
                    ))}
                  </section>
                )}
              </aside>
            </div>
          )}
          <footer className="page-footer">
            <span>
              <Sprout size={14} /> Kisan Voice
            </span>
            <span>Built around your next step, not a promise of approval.</span>
            <button onClick={() => setShowSources(true)}>
              Sources & limitations
            </button>
          </footer>
        </main>
        {c && tab === "journey" && (
          <div className="voice-dock">
            <div className="voice-dock-inner">
              <div className="voice-status">
                <span className={`voice-indicator ${voice.toLowerCase()}`} />
                <div>
                  <strong>{busy ? "Thinking" : voice}</strong>
                  <small>
                    {c.provider.voice === "fixture"
                      ? "Live speech not configured"
                      : "Tap to talk · Hindi first"}
                  </small>
                </div>
              </div>
              <div className="voice-tools">
                <button
                  className="icon-button"
                  aria-label="Repeat last prompt"
                  onClick={() => say(lastReply.current || prompt(c))}
                >
                  <RotateCcw size={19} />
                </button>
                <button
                  className="mic-button"
                  aria-label={
                    voice === "Listening"
                      ? "Finish recording"
                      : "Start microphone"
                  }
                  disabled={busy}
                  onClick={microphone}
                >
                  {voice === "Listening" ? (
                    <Square size={23} />
                  ) : (
                    <Mic size={25} />
                  )}
                </button>
                <button
                  className="icon-button"
                  aria-label="Pause conversation"
                  disabled={
                    busy ||
                    ["paused", "submit_unknown", "cancelled"].includes(c.state)
                  }
                  onClick={() => {
                    stopAll();
                    act("pause");
                  }}
                >
                  <Pause size={20} />
                </button>
              </div>
              <button
                className="sound-button"
                aria-label={
                  sound ? "Mute spoken responses" : "Enable spoken responses"
                }
                aria-pressed={sound}
                onClick={() => {
                  if (sound) stopPlayback();
                  setSound(!sound);
                }}
              >
                {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
                <span>{sound ? "Sound on" : "Sound off"}</span>
              </button>
            </div>
            <div className="accessible-input">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <input
                  aria-label="Type your response"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    c.state === "intake"
                      ? "Or type a fictional response…"
                      : "Say yes/no, correct an amount, repeat, help or pause…"
                  }
                  disabled={busy}
                />
                <button
                  type="submit"
                  className="send-button"
                  aria-label="Send response"
                  disabled={busy || !text.trim()}
                >
                  <ArrowUp size={19} />
                </button>
              </form>
              <label>
                <input
                  type="checkbox"
                  checked={audioConsent}
                  onChange={(e) => setAudioConsent(e.target.checked)}
                />{" "}
                Permit audio processing of fictional examples
                {c.provider.voice === "openai"
                  ? " by OpenAI · AI-generated voice"
                  : ""}
                .
              </label>
            </div>
          </div>
        )}
      </div>
      {operator && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="operator-title"
          >
            <button
              className="modal-close icon-button"
              aria-label="Close demo controls"
              onClick={() => setOperator(false)}
            >
              <X />
            </button>
            <span className="eyebrow">LOCAL OPERATOR PANEL</span>
            <h2 id="operator-title">Demo controls</h2>
            <p>
              Separate from the farmer journey. All fixtures and failures are
              simulated.
            </p>
            {!operatorReady ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await api("demo/unlock", {}, { "x-demo-token": token });
                    setOperatorReady(true);
                  });
                }}
              >
                <label className="field-label">
                  Operator token
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="From .env.local / runbook"
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Unlock local controls
                </button>
              </form>
            ) : (
              <>
                <label className="field-label">
                  Fictional scenario
                  <select
                    value={profile}
                    onChange={(e) => setProfile(e.target.value)}
                  >
                    {Object.entries(profiles).map(([id, p]) => (
                      <option key={id} value={id}>
                        {p.alias} · {p.description}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="button-row">
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => start(profile, true)}
                  >
                    Open seeded scenario
                  </button>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => start(profile, false)}
                  >
                    Start from intake
                  </button>
                </div>
                {c && (
                  <>
                    <div className="divider" />
                    <h3>Inject a recoverable failure</h3>
                    <div className="fault-grid">
                      {[
                        "submit_timeout",
                        "submit_timeout_no_commit",
                        "submit_failure",
                        "slot_unavailable",
                        "stale_rule",
                        "provider_outage",
                      ].map((f) => (
                        <button
                          className="secondary"
                          disabled={busy}
                          key={f}
                          onClick={() =>
                            act("demo", { operation: "fault", fault: f })
                          }
                        >
                          {f.replaceAll("_", " ")}
                        </button>
                      ))}
                    </div>
                    <div className="button-row">
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm("Reset only this synthetic case?"))
                            act("demo", {
                              operation: "reset",
                              confirmed: true,
                            });
                        }}
                      >
                        Reset current case
                      </button>
                      <button
                        className="subtle-button danger"
                        onClick={() => {
                          setOperator(false);
                          if (
                            window.confirm(
                              "Delete this synthetic case and its content?",
                            )
                          )
                            act("delete", { confirmed: true });
                        }}
                      >
                        Delete case
                      </button>
                    </div>
                    <p className="field-hint">
                      Voice: {c.provider.voice} · Interpretation:{" "}
                      {c.provider.interpretation} · {c.provider.ocr}
                    </p>
                  </>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
          </section>
        </div>
      )}
      {showSources && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="source-title"
          >
            <button
              className="modal-close icon-button"
              aria-label="Close sources"
              onClick={() => setShowSources(false)}
            >
              <X />
            </button>
            <span className="eyebrow">TRANSPARENT GUIDANCE</span>
            <h2 id="source-title">Sources & honest limits</h2>
            <p>
              Rule sheets are pinned to the supplied specification dated 29
              November 2026. The supplied review date is not independent
              verification. Use authorised assistance for current requirements.
            </p>
            <a
              className="source-link"
              href="https://pmkisan.gov.in/"
              target="_blank"
              rel="noreferrer"
            >
              PM-KISAN official scheme portal <ChevronRight size={17} />
            </a>
            <a
              className="source-link"
              href="https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13522"
              target="_blank"
              rel="noreferrer"
            >
              RBI Kisan Credit Card direction reference{" "}
              <ChevronRight size={17} />
            </a>
            <p>
              PM-KISAN is income support. KCC is credit subject to bank
              assessment. No bank-specific current interest rate or approval is
              promised. Rules expire in this demo on 1 January 2027.
            </p>
            <p>
              Document extraction uses prepared fixtures. It does not verify
              authenticity. Bhojpuri and Maithili preferences use Hindi replies;
              native dialect quality has not been validated.
            </p>
            <p>
              There are no real submissions, appointments, complaints, transfers
              or calls. Case records expire after 24 hours of inactivity. Cloud
              provider retention, when configured, is separate from local
              deletion.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
