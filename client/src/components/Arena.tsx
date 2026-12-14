import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Ear,
  Flag,
  Lightbulb,
  MessagesSquare,
  Pencil,
  Play,
  Search,
  Shield,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import { api, type ApiResponse } from "../api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";
import {
  PERSONALITY_BY_ID,
  SPECIES_BY_ID,
  arenaRank,
  effectiveStats,
  fluentWords,
  formatCountdown,
  petAttack,
  petName,
  skillTier,
  type Mode,
} from "../data/game";
import {
  DIALOGUE,
  LISTENING,
  SPEED,
  checkSpeed,
  pickByDanger,
  shuffle,
  type AnyQ,
} from "../data/questions";
import { PetImage, VariantBadge } from "./PetImage";
import { SpeechBubble } from "./SpeechBubble";
import { isSuppressed, pickLine } from "../data/speech";

type GameState = ApiResponse<typeof api, "getState">;
type ArenaPlayer = ApiResponse<typeof api, "getArena">["profile"];
type ArenaMode = Exclude<Mode, "review">;
const FIELDS = actionFields<typeof Actions>();

const MODE_INFO: Record<ArenaMode, { label: string; icon: typeof Ear }> = {
  listening: { label: "听力解码", icon: Ear },
  speed: { label: "极速抢答", icon: Zap },
  dialogue: { label: "情景对话", icon: MessagesSquare },
};

function NpcBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--mint)]/20 px-1.5 py-0.5 text-[10px] font-bold text-[var(--mint)]">
      <Bot size={10} aria-hidden /> 官方陪练
    </span>
  );
}

function PlayerLine({ player, sub }: { player: ArenaPlayer; sub?: string }) {
  const leadSpecies = SPECIES_BY_ID[player.leadSpeciesId];
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <PetImage speciesId={player.avatarSpeciesId} variant={player.avatarVariant} size={48} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 font-bold">
          <span className="truncate">{player.nickname}</span>
          {player.isNpc && <NpcBadge />}
          {player.isSelf && (
            <span className="rounded-full bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
              你
            </span>
          )}
        </p>
        <p className="truncate text-xs text-[var(--dim)]">
          {sub ??
            `${player.id} · ${arenaRank(player.rating)} ${player.rating} 分 · 出战 ${leadSpecies?.name} Lv.${player.leadLevel} · 会 ${player.vocabCount} 词`}
        </p>
      </div>
    </div>
  );
}

interface Session {
  battleId: number;
  opponent: ArenaPlayer;
  mode: ArenaMode;
  tier: number;
  queue: AnyQ[];
  idx: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  correct: number;
  phase: "ask" | "feedback" | "result";
  feedback: { correct: boolean; title: string; quality: number | null; hintCost: boolean } | null;
  pendingWon: boolean | null;
}

export function Arena({ state }: { state: GameState }) {
  const queryClient = useQueryClient();
  const lead = state.pets.find((p) => p.isLead) ?? state.pets[0] ?? null;
  const arena = useQuery({ queryKey: ["arena"], queryFn: () => api.getArena({}) });

  const [nickText, setNickText] = useState<string | null>(null);
  const [avatarPicking, setAvatarPicking] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<ArenaPlayer[] | null>(null);
  const [searchError, setSearchError] = useState("");
  const [target, setTarget] = useState<ArenaPlayer | null>(null);
  const [mode, setMode] = useState<ArenaMode>("listening");
  const [error, setError] = useState("");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["arena"] });
    queryClient.invalidateQueries({ queryKey: ["state"] });
  };
  const updateProfile = useMutation({
    mutationFn: (args: { nickname?: string; avatarPetId?: number }) =>
      api.updateArenaProfile(args),
    onError: (e) => setError(e.message),
    onSuccess: () => {
      setNickText(null);
      setAvatarPicking(false);
      setError("");
    },
    onSettled: invalidate,
  });
  const search = useMutation({
    mutationFn: (query: string) => api.searchPlayers({ query }),
    onError: (e) => setSearchError(e.message),
    onSuccess: (data) => {
      setSearchResults(data.results);
      setSearchError("");
    },
  });

  // ---- battle session ----
  const [session, setSession] = useState<Session | null>(null);
  const [input, setInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [timeMax, setTimeMax] = useState(1);
  const [plays, setPlays] = useState(0);
  const [freePlays, setFreePlays] = useState(0);
  const [slowArmed, setSlowArmed] = useState(false);
  const [charges, setCharges] = useState(0);
  const [skillUsed, setSkillUsed] = useState(false);
  const [eliminated, setEliminated] = useState<Set<number>>(new Set());
  const [glossShown, setGlossShown] = useState<string | null>(null);
  const [lettersShown, setLettersShown] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<ApiResponse<typeof api, "finishArenaBattle"> | null>(null);
  const learnedRef = useRef<string[]>([]);
  const exposedRef = useRef<string[]>([]);
  const startRef = useRef(Date.now());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const settledRef = useRef(false);
  const firstHitRef = useRef(true);

  const startBattle = useMutation({
    mutationFn: (args: { opponentId: string; mode: ArenaMode }) => api.startArenaBattle(args),
    onError: (e) => setError(e.message),
    onSuccess: (data, args) => {
      if (!lead) return;
      const tier =
        data.opponent.rating >= 1500
          ? 4
          : data.opponent.rating >= 1300
            ? 3
            : data.opponent.rating >= 1100
              ? 2
              : data.opponent.rating >= 900
                ? 1
                : 0;
      const pool = args.mode === "listening" ? LISTENING : args.mode === "speed" ? SPEED : DIALOGUE;
      const queue = pickByDanger<AnyQ>(pool, tier, 8);
      const playerMaxHp = effectiveStats(lead).hp;
      const enemyMaxHp = data.opponent.effStats.hp;
      learnedRef.current = [];
      exposedRef.current = [];
      settledRef.current = false;
      firstHitRef.current = true;
      setResult(null);
      setCharges(skillTier(lead)?.charges ?? 0);
      resetQuestion();
      setSession({
        battleId: data.battleId,
        opponent: data.opponent,
        mode: args.mode,
        tier,
        queue,
        idx: 0,
        playerHp: playerMaxHp,
        playerMaxHp,
        enemyHp: enemyMaxHp,
        enemyMaxHp,
        correct: 0,
        phase: "ask",
        feedback: null,
        pendingWon: null,
      });
      setError("");
    },
    onSettled: invalidate,
  });

  const finishBattle = useMutation({
    mutationFn: (args: Parameters<typeof api.finishArenaBattle>[0]) =>
      api.finishArenaBattle(args),
    onError: (e) => setError(e.message),
    onSuccess: (data) => setResult(data),
    onSettled: invalidate,
  });
  const abandon = useMutation({
    mutationFn: (battleId: number) => api.abandonArenaBattle({ battleId }),
    onSettled: invalidate,
  });

  function resetQuestion() {
    setSkillUsed(false);
    setEliminated(new Set());
    setGlossShown(null);
    setLettersShown(null);
    setRevealed(false);
    setPlays(0);
    setFreePlays(0);
    setSlowArmed(false);
    setInput("");
    startRef.current = Date.now();
  }

  const q = session?.queue[session.idx] ?? null;
  const leadSpecies = lead ? SPECIES_BY_ID[lead.speciesId] : undefined;
  const tierInfo = lead ? skillTier(lead) : null;
  const skillKind = leadSpecies?.skill.kind;
  const oppSpecies = session ? SPECIES_BY_ID[session.opponent.leadSpeciesId] : undefined;
  const oppSkillKind = oppSpecies?.skill.kind;

  // Speed timer
  useEffect(() => {
    if (!session || session.phase !== "ask" || !q || q.mode !== "speed" || !lead) return;
    const spdBonus = Math.floor(effectiveStats(lead).spd / 10);
    const timeTrait = oppSkillKind === "time" ? 5 : 0;
    const base = Math.max(60, 80 - session.tier * 2.5 + spdBonus - timeTrait);
    setTimeLeft(base);
    setTimeMax(base);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.idx, session?.battleId]);
  useEffect(() => {
    if (!session || session.phase !== "ask" || !q || q.mode !== "speed") return;
    const t = setInterval(() => setTimeLeft((v) => Math.max(0, v - 0.1)), 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.phase, session?.idx]);
  useEffect(() => {
    if (session?.phase === "ask" && q?.mode === "speed" && timeLeft === 0) answerSpeed(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  function playAudio() {
    if (!q || q.mode === "speed" || !q.audio || !session) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    if (a.src !== new URL(q.audio, document.baseURI).href) a.src = q.audio;
    const rate = (slowArmed ? 0.75 : 1) * (1 + session.tier * 0.05) * (oppSkillKind === "replay" || oppSkillKind === "slow" ? 1.05 : 1);
    a.playbackRate = rate;
    a.currentTime = 0;
    void a.play().catch(() => {});
    if (slowArmed) {
      setSlowArmed(false);
      setFreePlays((f) => f + 1);
    }
    setPlays((p) => p + 1);
  }

  function settle(won: boolean, correct: number, total: number) {
    if (!session || settledRef.current) return;
    settledRef.current = true;
    setSession({ ...session, phase: "result", pendingWon: won });
    finishBattle.mutate({
      battleId: session.battleId,
      won,
      correctCount: correct,
      totalQuestions: total,
      learnedPhrases: learnedRef.current,
      exposedPhrases: exposedRef.current,
    });
  }

  function resolveAnswer(correct: boolean, viaReveal = false) {
    if (!session || !q || !lead || session.phase !== "ask") return;
    const elapsed = (Date.now() - startRef.current) / 1000;
    let quality: number;
    if (viaReveal || revealed) quality = 0.3;
    else if (q.mode === "speed") quality = 0.55 + 0.95 * (timeLeft / Math.max(1, timeMax));
    else {
      quality = elapsed <= 8 ? 1.4 : elapsed <= 15 ? 1.15 : elapsed <= 25 ? 0.95 : 0.8;
      quality *= Math.pow(0.85, Math.max(0, plays - 2 - freePlays));
    }
    let { playerHp, enemyHp, correct: correctCount } = session;
    let title: string;
    let rescued = false;
    if (correct) {
      correctCount += 1;
      let dmg = Math.max(
        1,
        Math.round(petAttack(lead) * quality * (100 / (100 + session.opponent.effStats.def * 3))),
      );
      if (oppSkillKind === "rescue" && firstHitRef.current) {
        dmg = Math.max(1, Math.round(dmg / 2));
        title = `答对了，但对方宠物「${oppSpecies?.skill.name}」护体，第一击伤害减半（${dmg}）`;
      } else {
        title = quality >= 1.25 ? `快而准！打出 ${dmg} 点伤害` : `答对了，打出 ${dmg} 点伤害`;
      }
      firstHitRef.current = false;
      enemyHp = Math.max(0, enemyHp - dmg);
      if (!skillUsed && !viaReveal && q.mode !== "speed") {
        exposedRef.current = [
          ...exposedRef.current,
          q.mode === "listening"
            ? q.sentence.replace("___", q.options[q.answer] ?? "")
            : `${q.npc} ${q.options[q.answer] ?? ""}`,
        ];
      }
    } else {
      rescued = skillKind === "rescue" && charges > 0;
      if (rescued) setCharges((c) => c - 1);
      const counterBoost =
        oppSkillKind === "elim" || oppSkillKind === "star" || oppSkillKind === "gloss" || oppSkillKind === "firstletter"
          ? 1.1
          : 1;
      const taken = rescued
        ? 0
        : Math.max(
            1,
            Math.round(
              session.opponent.effStats.atk *
                counterBoost *
                (0.85 + Math.random() * 0.3) *
                (100 / (100 + effectiveStats(lead).def * 4)),
            ),
          );
      playerHp = Math.max(0, playerHp - taken);
      title = rescued
        ? "答错了不出招，但你的宠物替你挡下了反击！"
        : `答错了不出招（0 伤害），对方宠物反击 ${taken} 点！`;
    }
    const last = session.idx + 1 >= session.queue.length;
    const pendingWon =
      enemyHp <= 0
        ? true
        : playerHp <= 0
          ? false
          : last
            ? enemyHp / session.enemyMaxHp < playerHp / session.playerMaxHp &&
              correctCount * 2 > session.queue.length
            : null;
    setSession({
      ...session,
      playerHp,
      enemyHp,
      correct: correctCount,
      phase: "feedback",
      pendingWon,
      feedback: { correct, title, quality: correct ? quality : null, hintCost: skillUsed || viaReveal || rescued },
    });
  }

  function answerChoice(i: number) {
    if (!q || q.mode === "speed") return;
    resolveAnswer(i === q.answer);
  }
  function answerSpeed(timeout = false) {
    if (!q || q.mode !== "speed" || !session || session.phase !== "ask") return;
    if (timeout) return resolveAnswer(false);
    const correct = checkSpeed(q, input);
    if (correct && !revealed && !skillUsed) {
      const phrase = input.replace(/\s+/g, " ").trim();
      if (phrase) learnedRef.current = [...learnedRef.current, phrase];
    }
    resolveAnswer(correct);
  }

  const hasAudio = !!q && q.mode !== "speed" && !!q.audio;
  const skillApplicable = (() => {
    if (!q || !skillKind || !session || session.phase !== "ask") return false;
    switch (skillKind) {
      case "gloss":
      case "firstletter":
      case "star":
        return glossShown === null && lettersShown === null;
      case "elim":
        return q.mode !== "speed" && eliminated.size === 0;
      case "reveal":
        return !revealed;
      case "time":
        return q.mode === "speed";
      case "replay":
      case "slow":
        return hasAudio;
      case "rescue":
        return false;
    }
  })();

  function useSkill() {
    if (!q || !lead || !tierInfo || charges <= 0 || !skillApplicable) return;
    setSkillUsed(true);
    const kind = skillKind;
    if (kind === "gloss" || kind === "firstletter" || kind === "star") {
      if (kind !== "firstletter") setGlossShown(q.mode === "speed" ? `关键词：${q.hintEn}` : q.glossZh);
      if (kind !== "gloss") {
        const targetText = q.mode === "speed" ? (q.answers[0] ?? "") : (q.options[q.answer] ?? "");
        setLettersShown(
          targetText
            .split(" ")
            .map((w) => w.slice(0, tierInfo.power) + "·".repeat(Math.max(0, w.length - tierInfo.power)))
            .join(" "),
        );
      }
      setCharges((c) => c - 1);
    } else if (kind === "elim" && q.mode !== "speed") {
      const wrongIdx = q.options.map((_, i) => i).filter((i) => i !== q.answer);
      setEliminated(new Set(shuffle(wrongIdx).slice(0, tierInfo.power)));
      setCharges((c) => c - 1);
    } else if (kind === "reveal") {
      setRevealed(true);
      setCharges((c) => c - 1);
      if (q.mode === "speed") {
        setInput(q.answers[0] ?? "");
        resolveAnswer(true, true);
      }
    } else if (kind === "time" && q.mode === "speed") {
      setTimeLeft((t) => t + tierInfo.power);
      setTimeMax((t) => t + tierInfo.power);
      setCharges((c) => c - 1);
    } else if (kind === "replay") {
      setFreePlays((f) => f + 1);
      setCharges((c) => c - 1);
    } else if (kind === "slow") {
      setSlowArmed(true);
      setCharges((c) => c - 1);
    }
  }

  // ================= BATTLE =================
  if (session && lead && leadSpecies) {
    const opp = session.opponent;
    if (session.phase === "result") {
      const won = result?.won ?? session.pendingWon ?? false;
      return (
        <div className="anim-pop flex flex-col items-center gap-3 rounded-2xl bg-[var(--surface)] p-6 text-center">
          <PetImage speciesId={lead.speciesId} variant={lead.variant} size={110} bob={won} />
          <h2 className="font-display text-3xl font-bold">{won ? "对战胜利！" : "对战落败"}</h2>
          <p className="text-[var(--dim)]">
            对手 {opp.nickname}
            {opp.isNpc ? "（官方陪练）" : ""} · 答对 {session.correct} / {session.queue.length} 题
          </p>
          <div className="w-full max-w-sm text-left">
            <SpeechBubble
              line={pickLine(won ? "victory" : "defeat", session.correct)}
              vocab={fluentWords(lead)}
              speciesId={lead.speciesId}
              variant={lead.variant}
              mode={lead.wornStage}
              suppressed={isSuppressed(lead.wornStage, lead.words.length)}
            />
          </div>
          {finishBattle.isPending && <p className="text-[var(--dim)]">结算积分中…</p>}
          {result && (
            <div className="flex flex-wrap justify-center gap-2" role="status">
              <span
                className={`rounded-full px-3 py-1.5 font-bold ${
                  result.ratingDelta >= 0
                    ? "bg-[var(--mint)]/20 text-[var(--mint)]"
                    : "bg-[var(--coral)]/15 text-[var(--coral)]"
                }`}
              >
                积分 {result.ratingDelta >= 0 ? "+" : ""}
                {result.ratingDelta} → {result.rating}（{arenaRank(result.rating)}）
              </span>
              <span className="rounded-full bg-[var(--amber)]/20 px-3 py-1.5 font-bold text-[var(--amber)]">
                星尘 +{result.rewards.stardust}
              </span>
              <span className="rounded-full bg-[var(--mint)]/20 px-3 py-1.5 font-bold text-[var(--mint)]">
                宠物粮 +{result.rewards.feed}
              </span>
              {result.newWords.length > 0 && (
                <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1.5 font-bold text-[var(--accent)]">
                  {leadSpecies.name}学会新词：{result.newWords.slice(0, 5).join("、")}
                </span>
              )}
              {result.revivedWords.length > 0 && (
                <span className="rounded-full bg-[var(--mint)]/20 px-3 py-1.5 font-bold text-[var(--mint)]">
                  生疏词恢复：{result.revivedWords.slice(0, 5).join("、")}
                </span>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="font-semibold text-[var(--coral)]">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setSession(null);
              setTarget(null);
            }}
            className="font-display w-full rounded-2xl bg-[var(--accent)] py-3 text-lg font-bold text-[var(--on-accent)]"
          >
            返回对战大厅
          </button>
        </div>
      );
    }
    if (!q) return null;
    const hpBar = (value: number, max: number, color: string, label: string) => (
      <div className="w-32" role="img" aria-label={label}>
        <div className="h-3 overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }}
          />
        </div>
        <p className="mt-0.5 text-center text-xs font-semibold text-[var(--dim)]">
          {value} / {max}
        </p>
      </div>
    );
    return (
      <div className="flex flex-col gap-3">
        <section aria-label="对战场地" className="rounded-2xl bg-[var(--surface)] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col items-center gap-1">
              <PetImage speciesId={opp.leadSpeciesId} variant={opp.leadVariant} size={92} />
              <span className="flex flex-wrap items-center justify-center gap-1 text-sm font-bold">
                {oppSpecies?.name} <span className="text-[var(--dim)]">Lv.{opp.leadLevel}</span>
                <VariantBadge variant={opp.leadVariant} />
              </span>
              <span className="flex items-center gap-1 text-xs text-[var(--dim)]">
                {opp.nickname} {opp.isNpc && <NpcBadge />}
              </span>
              {hpBar(session.enemyHp, session.enemyMaxHp, "var(--coral)", `对方生命 ${session.enemyHp}/${session.enemyMaxHp}`)}
            </div>
            <span className="font-display pt-8 text-2xl font-bold text-[var(--dim)]">VS</span>
            <div className="flex flex-col items-center gap-1">
              <PetImage speciesId={lead.speciesId} variant={lead.variant} size={92} />
              <span className="text-sm font-bold">
                {petName(lead)} <span className="text-[var(--dim)]">Lv.{lead.level}</span>
              </span>
              <span className="text-xs text-[var(--dim)]">你 · {arenaRank(arena.data?.profile.rating ?? 1000)}</span>
              {hpBar(session.playerHp, session.playerMaxHp, "var(--mint)", `我方生命 ${session.playerHp}/${session.playerMaxHp}`)}
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="w-16" />
            <p className="text-center text-sm text-[var(--dim)]">
              第 {session.idx + 1} / {session.queue.length} 题 · 已答对 {session.correct} 题
            </p>
            <button
              type="button"
              onClick={() => {
                abandon.mutate(session.battleId);
                setSession(null);
              }}
              className="flex w-16 items-center justify-end gap-1 text-sm font-semibold text-[var(--dim)]"
            >
              <Flag size={14} aria-hidden /> 放弃
            </button>
          </div>
          <p className="mt-1 text-center text-xs text-[var(--dim)]">
            对方宠物技能「{oppSpecies?.skill.name}」：
            {oppSkillKind === "rescue"
              ? "第一击伤害减半"
              : oppSkillKind === "time"
                ? "你的抢答限时 −5 秒"
                : oppSkillKind === "replay" || oppSkillKind === "slow"
                  ? "听力语速更快"
                  : "反击伤害 +10%"}
            。异步对战：对方不在线，挑战的是它的出战宠物快照。
          </p>
        </section>

        <section aria-label="题目" className="rounded-2xl bg-[var(--surface)] p-4">
          {q.mode === "speed" ? (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <p className="font-bold">用英文说出这句话</p>
                <span className={`font-display text-xl font-bold ${timeLeft <= 10 ? "text-[var(--coral)]" : "text-[var(--accent)]"}`} aria-label={`剩余 ${Math.ceil(timeLeft)} 秒`}>
                  {formatCountdown(timeLeft)}
                </span>
              </div>
              <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                <div
                  className="h-full rounded-full transition-[width] duration-100"
                  style={{ width: `${(timeLeft / Math.max(1, timeMax)) * 100}%`, background: timeLeft <= 10 ? "var(--coral)" : "var(--accent)" }}
                />
              </div>
              <p className="font-display mb-3 text-center text-2xl font-bold">{q.zh}</p>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  answerSpeed(false);
                }}
              >
                <label className="sr-only" htmlFor="arena-speed-answer">输入英文答案</label>
                <input
                  id="arena-speed-answer"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={session.phase !== "ask"}
                  autoComplete="off"
                  autoCapitalize="none"
                  placeholder="Type in English…"
                  className="min-w-0 flex-1 rounded-xl border-2 border-[var(--border)] bg-[var(--panel)] px-3 py-2.5 text-lg"
                />
                <button
                  type="submit"
                  disabled={session.phase !== "ask" || !input.trim()}
                  className="font-display rounded-xl bg-[var(--accent)] px-4 py-2.5 text-lg font-bold text-[var(--on-accent)] disabled:opacity-40"
                >
                  出招
                </button>
              </form>
            </div>
          ) : (
            <div>
              {q.mode === "dialogue" && (
                <>
                  <p className="mb-2 text-sm text-[var(--dim)]">{q.sceneZh}</p>
                  <div className="rounded-2xl rounded-tl-md bg-[var(--panel)] p-3">
                    <p className="font-display text-lg font-semibold">{q.npc}</p>
                  </div>
                </>
              )}
              {q.mode === "listening" && (
                <p className="mb-3 font-bold">
                  {q.kind === "fill" ? "听句子，补上被吞掉的词" : "听句子，选出它的意思"}
                </p>
              )}
              {q.audio && (
                <div className="mt-3 flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={playAudio}
                    aria-label="播放音频"
                    className="font-display flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-lg font-bold text-[var(--on-accent)]"
                  >
                    <Play size={20} aria-hidden /> {plays === 0 ? "播放" : "重听"}
                  </button>
                  <p className="text-xs text-[var(--dim)]">
                    已播放 {plays} 次{plays > 2 + freePlays ? " · 再听将降低本题伤害" : ""}
                  </p>
                </div>
              )}
              {q.mode === "listening" && (
                <p className="font-display mt-3 text-center text-lg font-semibold">
                  {q.kind === "fill" || session.phase === "feedback" ? (
                    q.sentence
                  ) : (
                    <span className="text-[var(--dim)]">· · · · · · · · · ·</span>
                  )}
                </p>
              )}
              <div className="mt-3 grid gap-2">
                {q.options.map((opt, i) => {
                  const isOut = eliminated.has(i);
                  const isAnswer = i === q.answer;
                  const showState = session.phase === "feedback" || (revealed && isAnswer);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={isOut || session.phase !== "ask"}
                      onClick={() => answerChoice(i)}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left font-medium ${
                        isOut
                          ? "border-[var(--border)] text-[var(--dim)] line-through opacity-45"
                          : showState && isAnswer
                            ? "border-[var(--mint)] bg-[var(--mint)]/15"
                            : "border-[var(--border)] bg-[var(--panel)]"
                      }`}
                    >
                      <span className="font-display mr-2 font-bold text-[var(--dim)]">{"ABCD"[i]}</span>
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(glossShown || lettersShown) && (
            <div className="anim-pop mt-3 rounded-xl bg-[var(--accent)]/12 p-3 text-sm" role="status">
              {lettersShown && (
                <p>
                  答案轮廓：<span className="font-display text-base font-bold tracking-wider">{lettersShown}</span>
                </p>
              )}
              {glossShown && <p>释义提示：{glossShown}</p>}
            </div>
          )}

          {session.phase === "feedback" && session.feedback && (
            <div
              className={`anim-pop mt-3 rounded-xl p-3 ${session.feedback.correct ? "bg-[var(--mint)]/15" : "bg-[var(--coral)]/12"}`}
              role="status"
            >
              <p className="font-bold">{session.feedback.title}</p>
              {session.feedback.quality !== null && (
                <p className="mt-0.5 text-sm text-[var(--dim)]">
                  答题质量 ×{session.feedback.quality.toFixed(2)} 放大攻击 {petAttack(lead)}
                </p>
              )}
              {session.feedback.hintCost && (
                <p className="mt-0.5 text-sm font-semibold text-[var(--amber)]">
                  用了提示技能：本题英文不计入宠物学习
                </p>
              )}
              {!session.feedback.correct && (
                <p className="mt-1 text-sm">
                  正确答案：
                  <b>{q.mode === "speed" ? q.answers[0] : q.options[q.answer]}</b>
                </p>
              )}
              <p className="mt-1 text-sm text-[var(--dim)]">{q.explain}</p>
              {session.pendingWon === null ? (
                <button
                  type="button"
                  onClick={() => {
                    resetQuestion();
                    setSession({ ...session, idx: session.idx + 1, phase: "ask", feedback: null });
                  }}
                  className="mt-2 w-full rounded-xl bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]"
                >
                  下一题
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => settle(session.pendingWon ?? false, session.correct, session.queue.length)}
                  className="mt-2 w-full rounded-xl bg-[var(--amber)] py-2.5 font-bold text-[#3a2703]"
                >
                  查看对战结果
                </button>
              )}
            </div>
          )}
        </section>

        {session.phase === "ask" && (
          <section aria-label="宠物技能" className="flex flex-col gap-1">
            {skillKind === "rescue" ? (
              <p className="flex items-center gap-2 rounded-xl bg-[var(--panel)] px-3 py-2 text-sm font-semibold text-[var(--dim)]">
                <Shield size={16} aria-hidden />
                被动技能「{leadSpecies.skill.name}」：剩余 {charges} 次（答错自动触发）
              </p>
            ) : (
              <button
                type="button"
                onClick={useSkill}
                disabled={!skillApplicable || charges <= 0}
                className="flex items-center justify-center gap-2 rounded-xl bg-[var(--amber)] px-3 py-2.5 font-bold text-[#3a2703] disabled:opacity-40"
              >
                <Lightbulb size={17} aria-hidden />
                {leadSpecies.skill.name} · 剩 {charges} 次
                {!skillApplicable && <span className="text-xs font-medium">（本题不可用）</span>}
              </button>
            )}
            <p className="text-center text-xs text-[var(--dim)]">
              提示技能的代价：用了提示的题，英文不计入宠物学习
            </p>
          </section>
        )}
      </div>
    );
  }

  // ================= LOBBY =================
  if (arena.isPending) return <p className="py-10 text-center text-[var(--dim)]">正在进入对战大厅…</p>;
  if (arena.isError || !arena.data) {
    return (
      <div className="py-10 text-center">
        <p className="text-[var(--coral)]">对战大厅加载失败。</p>
        <button
          type="button"
          onClick={() => arena.refetch()}
          className="mt-2 rounded-xl bg-[var(--surface)] px-4 py-2 font-semibold"
        >
          重新加载
        </button>
      </div>
    );
  }
  const { profile, leaderboard, opponents, battles } = arena.data;
  const winRate =
    profile.wins + profile.losses > 0
      ? Math.round((profile.wins / (profile.wins + profile.losses)) * 100)
      : null;
  const expectedDelta = (opp: ArenaPlayer) => {
    const expected = 1 / (1 + Math.pow(10, (opp.rating - profile.rating) / 400));
    return {
      win: Math.max(5, Math.round(24 * (1 - expected))),
      lose: Math.min(-5, Math.round(24 * (0 - expected))),
    };
  };

  const opponentCard = (opp: ArenaPlayer) => {
    const delta = expectedDelta(opp);
    const active = target?.id === opp.id;
    return (
      <div key={opp.id} className="min-w-0 rounded-2xl bg-[var(--panel)] p-3">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <PlayerLine player={opp} />
          </div>
          <button
            type="button"
            disabled={opp.isSelf}
            onClick={() => setTarget(active ? null : opp)}
            aria-expanded={active}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--coral)] px-3 py-2 font-bold text-white disabled:opacity-40"
          >
            <Swords size={15} aria-hidden /> {opp.isSelf ? "这是你" : "挑战"}
          </button>
        </div>
        <p className="mt-1 text-xs text-[var(--dim)]">
          出战 {SPECIES_BY_ID[opp.leadSpeciesId]?.name} Lv.{opp.leadLevel} · 性格「
          {PERSONALITY_BY_ID[opp.leadPersonality]?.label}」· 生命 {opp.effStats.hp} · 攻击{" "}
          {opp.effStats.atk} · 防御 {opp.effStats.def} · 战绩 {opp.wins}胜{opp.losses}负 ·
          赢了约 +{delta.win} 分，输了约 {delta.lose} 分
        </p>
        {active && (
          <div className="anim-pop mt-2">
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="选择对战模式">
              {(Object.keys(MODE_INFO) as ArenaMode[]).map((m) => {
                const Icon = MODE_INFO[m].icon;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={`flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-sm font-bold ${
                      mode === m
                        ? "border-[var(--accent)] bg-[var(--accent)]/12"
                        : "border-transparent bg-[var(--surface)]"
                    }`}
                  >
                    <Icon size={15} aria-hidden /> {MODE_INFO[m].label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={startBattle.isPending || !lead}
              onClick={() => startBattle.mutate({ opponentId: opp.id, mode })}
              className="font-display mt-2 w-full rounded-2xl bg-[var(--accent)] py-3 text-lg font-bold text-[var(--on-accent)] disabled:opacity-40"
            >
              {startBattle.isPending ? "发起挑战中…" : `用${lead ? petName(lead) : "宠物"}挑战 ${opp.nickname}`}
            </button>
            <p className="mt-1 text-center text-xs text-[var(--dim)]">
              异步对战：8 道题答题出招打对方的出战宠物，答错它会反击；打完按积分差结算段位分与奖励。
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* profile */}
      <section aria-label="我的对战档案" className="rounded-2xl bg-[var(--surface)] p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAvatarPicking((v) => !v)}
            aria-label="更换头像宠物"
            aria-expanded={avatarPicking}
            className="relative shrink-0"
          >
            <PetImage speciesId={profile.avatarSpeciesId} variant={profile.avatarVariant} size={72} />
            <span className="absolute -right-1 -bottom-1 rounded-full bg-[var(--accent)] p-1 text-white">
              <Pencil size={11} aria-hidden />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            {nickText !== null ? (
              <form
                className="flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nickText.trim()) {
                    setError("昵称不能为空");
                    return;
                  }
                  updateProfile.mutate({ nickname: nickText.trim() });
                }}
              >
                <label className="sr-only" htmlFor="arena-nickname">对战昵称</label>
                <input
                  {...FIELDS.updateArenaProfile.nickname}
                  id="arena-nickname"
                  value={nickText}
                  onChange={(e) => setNickText(e.target.value)}
                  autoComplete="off"
                  className="min-w-0 flex-1 rounded-lg border-2 border-[var(--border)] bg-[var(--panel)] px-2 py-1 font-bold"
                />
                <button
                  type="submit"
                  disabled={updateProfile.isPending}
                  className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-sm font-bold text-[var(--on-accent)] disabled:opacity-40"
                >
                  保存
                </button>
                <button
                  type="button"
                  onClick={() => setNickText(null)}
                  className="rounded-lg bg-[var(--panel)] px-2.5 py-1 text-sm font-semibold"
                >
                  取消
                </button>
              </form>
            ) : (
              <p className="flex items-center gap-2">
                <span className="font-display truncate text-2xl font-bold">{profile.nickname}</span>
                <button
                  type="button"
                  onClick={() => setNickText(profile.nickname)}
                  aria-label="修改昵称"
                  className="flex items-center gap-0.5 rounded-full bg-[var(--panel)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                >
                  <Pencil size={11} aria-hidden /> 改名
                </button>
              </p>
            )}
            <p className="text-sm text-[var(--dim)]">
              玩家ID <b className="text-[var(--text)]">{profile.id}</b> · 别人可按昵称或ID搜到你
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm">
              <span className="rounded-full bg-[var(--amber)]/20 px-2 py-0.5 font-bold text-[var(--amber)]">
                {arenaRank(profile.rating)} · {profile.rating} 分
              </span>
              <span className="text-[var(--dim)]">
                {profile.wins}胜 {profile.losses}负{winRate !== null && ` · 胜率 ${winRate}%`}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[var(--dim)]">
              出战宠物 {SPECIES_BY_ID[profile.leadSpeciesId]?.name} Lv.{profile.leadLevel} · 会{" "}
              {profile.vocabCount} 词（在宠物页换出战宠，这里自动同步）
            </p>
          </div>
        </div>
        {avatarPicking && (
          <div className="anim-pop mt-3">
            <p className="text-sm font-semibold">选一只宠物当头像</p>
            <div className="mt-1.5 grid grid-cols-4 gap-2" role="group" aria-label="选择头像宠物">
              {state.pets.map((pet) => (
                <button
                  key={pet.id}
                  type="button"
                  disabled={updateProfile.isPending}
                  onClick={() => updateProfile.mutate({ avatarPetId: pet.id })}
                  aria-pressed={profile.avatarPetId === pet.id}
                  className={`flex flex-col items-center gap-0.5 rounded-xl border-2 p-1.5 ${
                    profile.avatarPetId === pet.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/10"
                      : "border-transparent bg-[var(--panel)]"
                  }`}
                >
                  <PetImage speciesId={pet.speciesId} variant={pet.variant} size={52} />
                  <span className="max-w-full truncate text-xs font-semibold">{petName(pet)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold text-[var(--coral)]">
            {error}
          </p>
        )}
      </section>

      {/* search */}
      <section aria-label="搜索玩家" className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display flex items-center gap-2 text-lg font-bold">
          <Search size={19} className="text-[var(--accent)]" aria-hidden /> 搜索玩家
        </h3>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!searchText.trim()) {
              setSearchError("先输入昵称或玩家ID，比如试试搜「陪练」或「NPC」");
              return;
            }
            search.mutate(searchText.trim());
          }}
        >
          <label className="sr-only" htmlFor="arena-search">按昵称或玩家ID搜索</label>
          <input
            {...FIELDS.searchPlayers.query}
            id="arena-search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="昵称或玩家ID，如 NPC-003"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border-2 border-[var(--border)] bg-[var(--panel)] px-3 py-2.5"
          />
          <button
            type="submit"
            disabled={search.isPending}
            className="rounded-xl bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-40"
          >
            搜索
          </button>
        </form>
        {searchError && (
          <p role="alert" className="mt-1.5 text-sm font-semibold text-[var(--coral)]">
            {searchError}
          </p>
        )}
        {searchResults !== null &&
          (searchResults.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--dim)]" role="status">
              没找到这个玩家。真人玩家接入后就能按昵称/ID互搜对战；现在可以先挑战下面的官方陪练。
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-1 gap-2">{searchResults.map(opponentCard)}</div>
          ))}
      </section>

      {/* opponents */}
      <section aria-label="推荐对手" className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display flex items-center gap-2 text-lg font-bold">
          <Swords size={19} className="text-[var(--coral)]" aria-hidden /> 推荐对手
        </h3>
        <p className="mt-0.5 text-sm text-[var(--dim)]">
          按积分接近程度排序。带「官方陪练」标记的是内置NPC对手，不是真人玩家——强度从新手到传说都有，赢强敌涨分更多。
        </p>
        <div className="mt-2 grid grid-cols-1 gap-2">{opponents.map(opponentCard)}</div>
      </section>

      {/* leaderboard */}
      <section aria-label="排行榜" className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display flex items-center gap-2 text-lg font-bold">
          <Trophy size={19} className="text-[var(--amber)]" aria-hidden /> 排行榜
        </h3>
        <ol className="mt-2 grid grid-cols-1 gap-1.5">
          {leaderboard.map((player, i) => (
            <li
              key={player.id}
              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 ${
                player.isSelf ? "bg-[var(--accent)]/12" : "bg-[var(--panel)]"
              }`}
            >
              <span
                className={`font-display w-7 shrink-0 text-center text-lg font-bold ${
                  i === 0 ? "text-[var(--amber)]" : "text-[var(--dim)]"
                }`}
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <PlayerLine
                  player={player}
                  sub={`${arenaRank(player.rating)} · ${player.wins}胜${player.losses}负 · ${SPECIES_BY_ID[player.leadSpeciesId]?.name} Lv.${player.leadLevel}`}
                />
              </div>
              <span className="font-display shrink-0 text-lg font-bold">{player.rating}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* records */}
      <section aria-label="对战记录" className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display text-lg font-bold">对战记录</h3>
        {battles.length === 0 ? (
          <p className="mt-1 text-sm text-[var(--dim)]">
            还没有对战记录。挑一个对手挑战，赢下第一场积分吧。
          </p>
        ) : (
          <ul className="mt-2 grid grid-cols-1 gap-1.5">
            {battles.map((b) => (
              <li key={b.id} className="flex items-center gap-2 rounded-xl bg-[var(--panel)] px-3 py-2 text-sm">
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                    b.status !== "finished"
                      ? "bg-[var(--border)] text-[var(--dim)]"
                      : b.won
                        ? "bg-[var(--mint)]/20 text-[var(--mint)]"
                        : "bg-[var(--coral)]/15 text-[var(--coral)]"
                  }`}
                >
                  {b.status === "abandoned" ? "放弃" : b.status !== "finished" ? "进行中" : b.won ? "胜" : "负"}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  vs {b.opponentNickname}
                  {b.opponentIsNpc && "（官方陪练）"} · {MODE_INFO[b.mode as ArenaMode]?.label ?? b.mode}
                  {b.status === "finished" && ` · 答对 ${b.correctCount}/${b.totalQuestions}`}
                </span>
                {b.status === "finished" && (
                  <span className={`shrink-0 font-bold ${b.ratingDelta >= 0 ? "text-[var(--mint)]" : "text-[var(--coral)]"}`}>
                    {b.ratingDelta >= 0 ? "+" : ""}
                    {b.ratingDelta} 分
                  </span>
                )}
                <span className="shrink-0 text-xs text-[var(--dim)]">
                  {new Date(b.createdAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
