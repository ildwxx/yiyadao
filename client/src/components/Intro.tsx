import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpenCheck, Gift, PawPrint, Play, RotateCcw, Sparkles } from "lucide-react";
import { SPECIES, fluentWords, type OwnedPet } from "../data/game";
import { isSuppressed } from "../data/speech";
import { PetImage } from "./PetImage";
import { SpeechBubble } from "./SpeechBubble";
import type { api, ApiResponse } from "../api";

type GameState = ApiResponse<typeof api, "getState">;
type Phase = "loading" | "opening" | "title";

const LOADING_TIPS = [
  "小贴士：宠物只会说你亲手打对过的英语，教它就是复习。",
  "小贴士：换一只新宠物上场，等于把核心句子再练一遍。",
  "小贴士：重复抽到的宠物会孵成新个体，对比后放生换碎片，普通版也能升闪光。",
  "小贴士：每只宠物的提示技能不一样，听力战带电耳兔准没错。",
  "小贴士：答错的题会进错题本，复习战答对才算出师。",
];

const TITLE_LETTERS = ["咿", "呀", "岛"];

// The three pets that greet you: your lead in the middle, two companions
// beside it (owned ones first, island regulars as stand-ins).
function greetingTrio(data: GameState | undefined): { speciesId: string; variant: number }[] {
  const lead = data?.pets.find((p) => p.isLead) ?? data?.pets[0];
  const others = (data?.pets ?? []).filter((p) => p.id !== lead?.id);
  const fallback = ["dianer", "paopao", "taituan"];
  const side = (i: number) => {
    const owned = others[i];
    if (owned) return { speciesId: owned.speciesId, variant: owned.variant };
    return { speciesId: fallback[i] ?? "taituan", variant: 0 };
  };
  return [
    side(0),
    lead
      ? { speciesId: lead.speciesId, variant: lead.variant }
      : { speciesId: "taituan", variant: 0 },
    side(1),
  ];
}

function leadPet(data: GameState | undefined): OwnedPet | undefined {
  return data?.pets.find((p) => p.isLead) ?? data?.pets[0];
}

export function Intro({
  data,
  isError,
  onRetry,
  onStart,
}: {
  data: GameState | undefined;
  isError: boolean;
  onRetry: () => void;
  onStart: () => void;
}) {
  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [tipIndex, setTipIndex] = useState(() =>
    Math.floor(Math.random() * LOADING_TIPS.length),
  );
  const ticks = useRef(0);

  const trio = greetingTrio(data);
  const lead = leadPet(data);

  // Loading: progress creeps toward 90 while data is in flight, completes
  // when it lands; a short minimum keeps the screen from flashing by.
  useEffect(() => {
    if (phase !== "loading") return;
    const minTicks = reducedMotion ? 4 : 11; // ~1s of 90ms ticks
    const tick = window.setInterval(() => {
      ticks.current += 1;
      setProgress((p) => {
        if (data || isError) return Math.min(100, p + 14);
        return Math.min(90, p + Math.max(1, (90 - p) * 0.08));
      });
      if ((data || isError) && ticks.current >= minTicks) {
        window.clearInterval(tick);
        setProgress(100);
        setPhase(isError || reducedMotion ? "title" : "opening");
      }
    }, 90);
    const tipTimer = window.setInterval(
      () => setTipIndex((i) => (i + 1) % LOADING_TIPS.length),
      2600,
    );
    return () => {
      window.clearInterval(tick);
      window.clearInterval(tipTimer);
    };
  }, [phase, data, isError, reducedMotion]);

  // Opening plays once, then settles into the title screen.
  useEffect(() => {
    if (phase !== "opening") return;
    const t = window.setTimeout(() => setPhase("title"), 2800);
    return () => window.clearTimeout(t);
  }, [phase]);

  const shell =
    "fixed inset-0 z-30 flex flex-col overflow-hidden bg-[var(--bg)] pt-safe pb-safe text-[var(--text)]";
  const backdrop = (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_60%_at_50%_0%,rgba(124,92,255,0.28),transparent_65%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_108%,rgba(61,220,151,0.20),transparent_70%)]" />
      <Sparkles className="anim-sparkle absolute top-[12%] left-[12%] text-[var(--amber)]" size={20} />
      <Sparkles
        className="anim-sparkle absolute top-[20%] right-[14%] text-[var(--accent)]"
        size={16}
        style={{ animationDelay: "0.7s" }}
      />
      <Sparkles
        className="anim-sparkle absolute top-[46%] left-[7%] text-[#7be3ff]"
        size={14}
        style={{ animationDelay: "1.2s" }}
      />
      <Sparkles
        className="anim-sparkle absolute right-[8%] bottom-[30%] text-[var(--amber)]"
        size={15}
        style={{ animationDelay: "0.4s" }}
      />
    </div>
  );

  if (phase === "loading") {
    return (
      <div className={shell} role="status" aria-label="正在登上咿呀岛">
        {backdrop}
        <div className="relative flex flex-1 flex-col items-center justify-center px-8">
          <div className="anim-bob">
            <PetImage speciesId={trio[1]?.speciesId ?? "taituan"} variant={trio[1]?.variant ?? 0} size={132} rounded="rounded-[2rem]" />
          </div>
          <p className="font-display mt-6 text-2xl font-bold tracking-wide">正在登上咿呀岛…</p>
          <div
            className="mt-5 h-3 w-full max-w-xs overflow-hidden rounded-full bg-[var(--border)]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            aria-label="载入进度"
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),#3ddc97)] transition-[width] duration-150 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-sm font-semibold text-[var(--dim)]">{Math.round(progress)}%</p>
          <p key={tipIndex} className="anim-pop mt-8 max-w-sm text-center text-sm leading-relaxed text-[var(--dim)]">
            {LOADING_TIPS[tipIndex]}
          </p>
        </div>
      </div>
    );
  }

  if (phase === "opening") {
    return (
      <div className={shell} onClick={() => setPhase("title")}>
        {backdrop}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPhase("title");
          }}
          className="absolute top-safe right-4 z-10 mt-3 rounded-full bg-[var(--surface)]/80 px-4 py-1.5 text-sm font-semibold text-[var(--dim)]"
          aria-label="跳过开场动画"
        >
          跳过
        </button>
        <div className="relative flex flex-1 flex-col items-center justify-center px-6">
          <div className="flex items-end justify-center gap-3 sm:scale-125" aria-hidden>
            {trio.map((pet, i) => (
              <div
                key={i}
                className="anim-intro-rise flex flex-col items-center"
                style={{ animationDelay: `${0.15 + i * 0.28}s` }}
              >
                <span
                  className="anim-pop mb-2 rounded-2xl rounded-bl-md bg-[var(--surface)] px-2.5 py-1 font-display text-sm font-bold shadow-sm"
                  style={{ animationDelay: `${0.75 + i * 0.28}s`, animationFillMode: "backwards" }}
                >
                  {["咿…呀…", "H-hello…!", "呀！"][i]}
                </span>
                <PetImage
                  speciesId={pet.speciesId}
                  variant={pet.variant}
                  size={i === 1 ? 124 : 84}
                  rounded="rounded-[1.75rem]"
                />
              </div>
            ))}
          </div>
          <h1 className="font-display mt-8 flex items-baseline gap-1 text-7xl font-extrabold tracking-wide" aria-label="咿呀岛">
            {TITLE_LETTERS.map((ch, i) => (
              <span
                key={ch}
                aria-hidden
                className="anim-intro-letter inline-block text-[var(--accent)] drop-shadow-[0_4px_0_rgba(124,92,255,0.25)]"
                style={{ animationDelay: `${1.15 + i * 0.22}s` }}
              >
                {ch}
              </span>
            ))}
          </h1>
          <p
            className="anim-intro-fade mt-3 text-base font-semibold text-[var(--dim)]"
            style={{ animationDelay: "1.95s" }}
          >
            教宠物说英语，它结巴，你进步
          </p>
        </div>
        <p className="relative pb-6 text-center text-xs text-[var(--dim)]">轻点任意处跳过</p>
      </div>
    );
  }

  // Title screen.
  const collected = data?.collection.length ?? 0;
  const dexTotal = SPECIES.length * 3;
  return (
    <div className={shell}>
      {backdrop}
      <div className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8">
        <h1
          className="font-display anim-title-glow flex items-baseline gap-1 text-8xl font-extrabold tracking-wide"
          aria-label="咿呀岛"
        >
          {TITLE_LETTERS.map((ch, i) => (
            <span
              key={ch}
              aria-hidden
              className="anim-intro-letter inline-block text-[var(--accent)] drop-shadow-[0_5px_0_rgba(124,92,255,0.25)]"
              style={{ animationDelay: `${i * 0.12}s` }}
            >
              {ch}
            </span>
          ))}
        </h1>
        <p className="mt-3 text-base font-semibold text-[var(--dim)]">
          教宠物说英语，它结巴，你进步
        </p>

        <div className="mt-8 flex items-end justify-center gap-3 sm:scale-110" aria-hidden>
          {trio.map((pet, i) => (
            <div key={i} className={i === 1 ? "anim-bob" : ""} style={i === 1 ? undefined : { transform: "translateY(6px)" }}>
              <PetImage
                speciesId={pet.speciesId}
                variant={pet.variant}
                size={i === 1 ? 136 : 88}
                rounded="rounded-[2rem]"
              />
            </div>
          ))}
        </div>

        {lead && (
          <div className="mt-6 w-full max-w-sm">
            <SpeechBubble
              line="Hello! Let's learn English together!"
              vocab={fluentWords(lead)}
              speciesId={lead.speciesId}
              variant={lead.variant}
              avatarSize={40}
              mode={lead.wornStage}
              suppressed={isSuppressed(lead.wornStage, lead.words.length)}
            />
          </div>
        )}

        {isError ? (
          <div className="mt-8 text-center">
            <p className="font-semibold text-[var(--coral)]">岛上的信号断了，游戏数据没加载出来。</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-display text-lg font-bold text-[var(--on-accent)]"
            >
              <RotateCcw size={19} aria-hidden /> 重新登岛
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={onStart}
              className="anim-pop font-display mt-8 inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-10 py-4 text-2xl font-extrabold text-[var(--on-accent)] shadow-[0_10px_28px_rgba(124,92,255,0.45)] active:scale-95"
              aria-label="开始游戏"
            >
              <Play size={26} aria-hidden /> 开始游戏
            </button>
            {data && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-[var(--dim)]">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1">
                  <PawPrint size={15} aria-hidden /> 宠物 {data.pets.length} 只
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1">
                  <BookOpenCheck size={15} aria-hidden /> 图鉴 {collected}/{dexTotal}
                </span>
                {data.player.canClaimDaily && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--amber)] px-3 py-1 font-bold text-[#3a2703]">
                    <Gift size={15} aria-hidden /> 今日奖励待领取
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
