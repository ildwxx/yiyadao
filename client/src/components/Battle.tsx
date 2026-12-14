import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
BookOpenCheck,
Crown,
Ear,
Flag,
Hourglass,
Lightbulb,
Lock,
MessagesSquare,
Play,
Shield,
Sparkles,
Star,
Swords,
Turtle,
Volume2,
Zap,
} from "lucide-react";
import { api, type ApiResponse } from "../api";
import {
ZONES,
crushState,
formatCountdown,
fluentWords,
highestUnlockedTier,
nextUnlock,
petPower,
pickCowardLine,
powerTier,
zoneInfo,
zoneUnlocked,
PERSONALITY_BY_ID,
RARITY_COLOR,
RARITY_LABEL,
SNACK_BY_ID,
SPECIES,
SPECIES_BY_ID,
captureRate,
effectiveStats,
petAttack,
petName,
skillTier,
snackReaction,
type Crush,
type Mode,
type OwnedPet,
type Progress,
type Rarity,
} from "../data/game";
import {
DIALOGUE,
LISTENING,
SPEED,
checkSpeed,
pickByTier,
pickFamiliar,
shuffle,
type AnyQ,
type DialogueQ,
type ListeningQ,
type SpeedQ,
} from "../data/questions";
import { PetImage, VariantBadge } from "./PetImage";
import { PetCompare, type CompareOutcome } from "./PetCompare";
import { BallIcon, PetStats } from "./PetStats";
import { SpeechBubble } from "./SpeechBubble";
import { SPEECH_STAGES, extractWords, isSuppressed, pickLine, speechStage } from "../data/speech";

type GameState = ApiResponse<typeof api, "getState">;

// Review-mode foe strength by chosen zone (wild foes are rolled
// server-side). HP tuned so ~5-7 solid answers KO it at a fair zone;
// crushing a low zone ends it in a hit or two.
const REVIEW_FOE = [
  { hp: 40, atk: 9 },
  { hp: 55, atk: 12 },
  { hp: 70, atk: 15 },
  { hp: 85, atk: 18 },
  { hp: 100, atk: 21 },
];

const MODE_INFO: Record<Exclude<Mode, "review">, { label: string; desc: string; icon: typeof Ear }> = {
  listening: { label: "听力解码战", desc: "听真人语速的连读句子，选对意思、补上被吞掉的词", icon: Ear },
  speed: { label: "极速抢答战", desc: "看中文打出英文，每题有一分多钟慢慢打，打得越快伤害越高", icon: Zap },
  dialogue: { label: "情景对话战", desc: "对方先开口，你要在真实场景里接对下一句", icon: MessagesSquare },
};

interface Enemy {
  speciesId: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  variant: number;
  rarity: Rarity;
  encounterId: number | null; // null in review mode (no capture)
  zoneTier: number; // zone the player chose for this battle
}

interface Feedback {
  correct: boolean;
  damage: number; // damage dealt to the enemy (0 when wrong — stats never substitute for answering)
  taken: number; // damage taken by the player
  rescued: boolean;
  crit: boolean;
  title: string;
  quality: number | null; // answer-quality multiplier applied to attack
  hintCost: boolean; // a hint skill was used: this question teaches the pet nothing
  crushMult: number; // >1 while crushing old ground
  oneShot: boolean; // a single correct answer emptied the enemy's bar
}

export function Battle({
  state,
  startSignal,
  onGoPets,
}: {
  state: GameState;
  startSignal: { mode: Mode; nonce: number } | null;
  onGoPets: () => void;
}) {
  const queryClient = useQueryClient();
  const lead = state.pets.find((p) => p.isLead) ?? state.pets[0] ?? null;

  const [phase, setPhase] = useState<"setup" | "fight" | "capture" | "result">("setup");
  const [mode, setMode] = useState<Mode>("listening");
  // Zone picked by the player (null = not picked yet, use the
  // recommended frontier zone). Never auto-raised by pet strength.
  const [zonePick, setZonePick] = useState<number | null>(null);

  // ---- fight state ----
  const [queue, setQueue] = useState<AnyQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [enemy, setEnemy] = useState<Enemy | null>(null);
  const [enemyHp, setEnemyHp] = useState(0);
  const [playerHp, setPlayerHp] = useState(0);
  const [playerMaxHp, setPlayerMaxHp] = useState(100);
  const [qPhase, setQPhase] = useState<"ask" | "feedback">("ask");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [eliminated, setEliminated] = useState<Set<number>>(new Set());
  const [glossShown, setGlossShown] = useState<string | null>(null);
  const [lettersShown, setLettersShown] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [plays, setPlays] = useState(0);
  const [freePlays, setFreePlays] = useState(0);
  const [slowArmed, setSlowArmed] = useState(false);
  const [charges, setCharges] = useState(0);
  const [input, setInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [timeMax, setTimeMax] = useState(1);
  const [hitFx, setHitFx] = useState<{ side: "enemy" | "player"; amount: number; crit: boolean; crush: boolean; key: number } | null>(null);
  const [starting, setStarting] = useState(false);
  const [setupError, setSetupError] = useState("");
  // ---- capture state ----
  const [lureSnackId, setLureSnackId] = useState<string | null>(null);
  const [throwState, setThrowState] = useState<"idle" | "throwing" | "shaking" | "done">("idle");
  const [captureMsg, setCaptureMsg] = useState("");
  const [capturedPet, setCapturedPet] = useState<OwnedPet | null>(null);
  const [captureOver, setCaptureOver] = useState(false); // fled or captured: no more throws
  const [ballsLeft, setBallsLeft] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [pendingEnd, setPendingEnd] = useState<boolean | null>(null);
  const [skillUsed, setSkillUsed] = useState(false); // hint used on current question
  const [battleTier, setBattleTier] = useState(0); // frozen zone tier for this fight
  const [battleCrush, setBattleCrush] = useState<Crush>({ gap: 0, damageMult: 1, takenMult: 1, label: null });
  const [compareOutcome, setCompareOutcome] = useState<CompareOutcome | null>(null);

  const wrongRef = useRef<{ id: string; mode: string }[]>([]);
  const masteredRef = useRef<string[]>([]);
  // English the player typed correctly this fight — the lead pet memorizes
  // it on the spot (and for good, once the battle settles server-side).
  const learnedRef = useRef<string[]>([]);
  // English met in correctly answered choice questions (no hint used):
  // refreshes known words' freshness without teaching new ones.
  const exposedRef = useRef<string[]>([]);
  const [sessionWords, setSessionWords] = useState<string[]>([]);
  const startRef = useRef<number>(Date.now());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finishedRef = useRef(false);
  const resultRef = useRef<{ won: boolean }>({ won: false });

  const q = queue[idx] ?? null;
  const leadSpecies = lead ? SPECIES_BY_ID[lead.speciesId] : undefined;
  const tier = lead ? skillTier(lead) : null;
  const skillKind = leadSpecies?.skill.kind;
  const vocab = new Set([...(lead ? fluentWords(lead) : []), ...sessionWords]);
  const leadSuppressed = lead ? isSuppressed(lead.wornStage, lead.words.length) : false;
  // Zone unlock progress from real game state.
  const progress: Progress = {
    speciesCollected: new Set(state.collection.map((c) => c.speciesId)).size,
    bestVocab: Math.max(0, ...state.pets.map((p) => p.words.length)),
    battlesWon: state.player.battlesWon,
  };
  const highestUnlocked = highestUnlockedTier(progress);
  const leadPowerTier = lead ? powerTier(lead) : 0;
  // Recommended starting zone: the frontier, unless the lead pet is
  // much weaker than it — then its own level. The player can always
  // pick lower (crush) or any unlocked zone instead.
  const recommendedZone = Math.min(highestUnlocked, Math.max(leadPowerTier, 0));
  const selectedZone = zonePick ?? recommendedZone;
  const zone = zoneInfo(selectedZone);
  const selectedUnlocked = zoneUnlocked(zone, progress);
  const selectedCrush = lead ? crushState(lead, selectedZone) : null;
  const upcoming = nextUnlock(progress);

  const finish = useMutation({
    mutationFn: (args: Parameters<typeof api.finishBattle>[0]) => api.finishBattle(args),
    onError: () => {},
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });

  // Review-mode entry signal from the 错题本 tab.
  useEffect(() => {
    if (startSignal) {
      setMode(startSignal.mode);
      setPhase("setup");
    }
  }, [startSignal]);

  // Speed-mode countdown.
  useEffect(() => {
    if (phase !== "fight" || qPhase !== "ask" || !q || q.mode !== "speed") return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          clearInterval(t);
          return 0;
        }
        return Math.max(0, prev - 0.1);
      });
    }, 100);
    return () => clearInterval(t);
  }, [phase, qPhase, idx, q]);

  useEffect(() => {
    if (phase === "fight" && q?.mode === "speed" && qPhase === "ask" && timeLeft === 0) {
      answerSpeed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const wrongPool = state.wrong;

  function pickQuestions(m: Mode, zoneTierNum: number, crush: Crush): AnyQ[] {
    // Crushing old ground: questions built from words the pet already
    // knows (stale ones first) — a victory lap that quietly reviews.
    // Otherwise the chosen zone sets the question difficulty.
    const pick = <T extends AnyQ>(pool: T[]): AnyQ[] =>
      crush.gap >= 1 && lead
        ? pickFamiliar(pool, new Set(lead.words), new Set(lead.staleWords))
        : pickByTier(pool, zoneTierNum);
    if (m === "listening") return pick(LISTENING);
    if (m === "speed") return pick(SPEED);
    if (m === "dialogue") return pick(DIALOGUE);
    const ids = shuffle(wrongPool.map((w) => w.questionId));
    const qs = ids
      .map((id) => [...LISTENING, ...SPEED, ...DIALOGUE].find((x) => x.id === id))
      .filter((x): x is AnyQ => !!x)
      .slice(0, 10);
    return qs;
  }

  async function startBattle() {
    if (!lead || starting || !selectedUnlocked) return;
    const crush = crushState(lead, selectedZone);
    const qs = pickQuestions(mode, selectedZone, crush);
    if (qs.length === 0) return;
    setBattleTier(selectedZone);
    setBattleCrush(crush);
    let foe: Enemy;
    if (mode === "review") {
      const sp = SPECIES[Math.floor(Math.random() * SPECIES.length)] ?? SPECIES[0];
      if (!sp) return;
      const rf = REVIEW_FOE[selectedZone] ?? REVIEW_FOE[0]!;
      const lvl =
        zone.enemyLevel[0] +
        Math.floor(Math.random() * (zone.enemyLevel[1] - zone.enemyLevel[0] + 1));
      foe = {
        speciesId: sp.id,
        level: lvl,
        maxHp: rf.hp,
        atk: rf.atk,
        def: 4 + selectedZone,
        variant: 0,
        rarity: sp.rarity,
        encounterId: null,
        zoneTier: selectedZone,
      };
    } else {
      // The wild pet is rolled server-side so a capture later creates
      // exactly this individual.
      setStarting(true);
      setSetupError("");
      try {
        const enc = await api.startEncounter({ zoneTier: selectedZone, leadPetId: lead.id });
        foe = {
          speciesId: enc.speciesId,
          level: enc.level,
          maxHp: enc.maxHp,
          atk: enc.atk,
          def: enc.def,
          variant: enc.variant,
          rarity: enc.rarity,
          encounterId: enc.encounterId,
          zoneTier: enc.zoneTier,
        };
        setBattleTier(enc.zoneTier);
      } catch (e) {
        setSetupError(e instanceof Error ? e.message : "没找到野生宠物，再试一次");
        setStarting(false);
        return;
      }
      setStarting(false);
    }
    setEnemy(foe);
    setEnemyHp(foe.maxHp);
    const maxHp = effectiveStats(lead).hp;
    setPlayerMaxHp(maxHp);
    setPlayerHp(maxHp);
    setLureSnackId(null);
    setThrowState("idle");
    setCaptureMsg("");
    setCapturedPet(null);
    setCaptureOver(false);
    setBallsLeft(state.player.balls);
    setQueue(qs);
    setIdx(0);
    setCorrectCount(0);
    wrongRef.current = [];
    masteredRef.current = [];
    learnedRef.current = [];
    exposedRef.current = [];
    setCompareOutcome(null);
    setSessionWords([]);
    finishedRef.current = false;
    finish.reset();
    setCharges(tier?.charges ?? 0);
    resetQuestion();
    setPhase("fight");
  }

  function resetQuestion() {
    setSkillUsed(false);
    setQPhase("ask");
    setFeedback(null);
    setPendingEnd(null);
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

  // Set up the timer when a speed question becomes active.
  useEffect(() => {
    if (phase === "fight" && q?.mode === "speed" && qPhase === "ask") {
      const spdBonus = lead ? Math.floor(effectiveStats(lead).spd / 10) : 0;
      const base = Math.max(60, zoneInfo(battleTier).speedSecs + spdBonus);
      setTimeLeft(base);
      setTimeMax(base);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, idx, queue]);

  function playAudio() {
    if (!q || (q.mode !== "listening" && q.mode !== "dialogue")) return;
    const src = q.mode === "listening" ? q.audio : q.audio;
    if (!src) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const a = audioRef.current;
    if (a.src !== new URL(src, document.baseURI).href) a.src = src;
    a.playbackRate = (slowArmed ? 0.75 : 1) * zoneInfo(battleTier).playbackRate;
    a.currentTime = 0;
    void a.play().catch(() => {});
    if (slowArmed) {
      setSlowArmed(false);
      setFreePlays((f) => f + 1);
    }
    setPlays((p) => p + 1);
  }

  function replayPenalty(): number {
    const extra = Math.max(0, plays - 2 - freePlays);
    return Math.pow(0.85, extra);
  }

  function settleBattle(won: boolean, finalCorrect: number) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    resultRef.current = { won };
    setPhase("result");
    finish.mutate({
      mode,
      won,
      correctCount: finalCorrect,
      wrong: wrongRef.current,
      masteredIds: mode === "review" ? masteredRef.current : [],
      leadPetId: lead?.id,
      learnedPhrases: learnedRef.current,
      exposedPhrases: exposedRef.current,
      enemySpeciesId: enemy?.speciesId,
      zoneTier: battleTier,
    });
  }

  function afterFeedback(nextEnemyHp: number, nextPlayerHp: number, finalCorrect: number) {
    // Don't jump straight to the result screen: the player should get to
    // read this question's explanation first, then tap 查看战果.
    if (nextEnemyHp <= 0) setPendingEnd(true);
    else if (nextPlayerHp <= 0) setPendingEnd(false);
    else if (idx + 1 >= queue.length) {
      // Questions ran out with both standing: decide by remaining HP
      // share, same as the arena — answering 8 of 10 correctly must not
      // read as a defeat just because the foe's bar wasn't emptied. The
      // majority gate keeps a half-right performance from winning on
      // shares alone (the foe's battle HP is scaled down, so shares
      // inherently lean toward the player).
      const enemyShare = enemy ? nextEnemyHp / enemy.maxHp : 1;
      const playerShare = nextPlayerHp / Math.max(1, playerMaxHp);
      setPendingEnd(enemyShare < playerShare && finalCorrect * 2 > queue.length);
    }
  }

  const canCapture = mode !== "review" && enemy?.encounterId != null;

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function throwBall() {
    if (!enemy?.encounterId || !lead || throwState === "throwing" || throwState === "shaking") return;
    setThrowState("throwing");
    setCaptureMsg("");
    try {
      const [res] = await Promise.all([
        api.attemptCapture({
          encounterId: enemy.encounterId,
          correctCount,
          leadPetId: lead.id,
          lureSnackId: lureSnackId ?? undefined,
        }),
        sleep(700),
      ]);
      setBallsLeft(res.ballsLeft);
      setLureSnackId(null);
      setThrowState("shaking");
      await sleep(1600);
      setThrowState("done");
      queryClient.invalidateQueries({ queryKey: ["state"] });
      const foeName = SPECIES_BY_ID[enemy.speciesId]?.name ?? "野生宠物";
      if (res.captured && res.pet) {
        setCapturedPet(res.pet);
        setCaptureOver(true);
        setCaptureMsg(`收服成功！野生的${foeName}成为了你的伙伴！`);
      } else if (res.fled) {
        setCaptureOver(true);
        setCaptureMsg(`它挣脱了咿呀球，醒过来一溜烟跑掉了……`);
      } else {
        setCaptureMsg(`哎呀，它挣脱出来了！${res.ballsLeft > 0 ? "再扔一颗试试？" : "咿呀球用完了……"}`);
        if (res.ballsLeft <= 0) setCaptureOver(true);
      }
    } catch (e) {
      setThrowState("idle");
      setCaptureMsg(e instanceof Error ? e.message : "扔球失败，再试一次");
    }
  }

  async function giveUpCapture() {
    if (enemy?.encounterId && !captureOver) {
      try {
        await api.skipCapture({ encounterId: enemy.encounterId });
      } catch {
        // letting it go anyway
      }
    }
    settleBattle(true, correctCount);
  }

  function fleeBattle() {
    if (enemy?.encounterId) {
      void api.skipCapture({ encounterId: enemy.encounterId }).catch(() => {});
    }
    setPhase("setup");
  }

  function markWrong(question: AnyQ) {
    if (mode !== "review") {
      wrongRef.current = [...wrongRef.current, { id: question.id, mode: question.mode }];
    } else {
      // wrong again in review: stays in the pool (server keeps it because it is not mastered)
      wrongRef.current = [...wrongRef.current, { id: question.id, mode: question.mode }];
    }
  }

  function resolveAnswer(correct: boolean, viaReveal = false) {
    if (!q || !lead || !enemy) return;
    const elapsed = (Date.now() - startRef.current) / 1000;
    // Answer quality is the gate: attack stats only amplify what the
    // answer earns. Fast and accurate -> big multiplier; slow, replayed
    // or revealed -> the same pet hits like a wet noodle. Wrong or
    // timed out -> no attack at all, however strong the pet is.
    let quality: number;
    if (viaReveal || revealed) {
      quality = 0.3;
    } else if (q.mode === "speed") {
      // Slow typing still lands a real hit (kid-paced timers); speed
      // only adds the bonus on top.
      quality = 0.55 + 0.95 * (timeLeft / Math.max(1, timeMax));
    } else {
      quality = elapsed <= 8 ? 1.4 : elapsed <= 15 ? 1.15 : elapsed <= 25 ? 0.95 : 0.8;
      quality *= replayPenalty();
    }
    if (correct) {
      const eff = effectiveStats(lead);
      // Crushing old ground: the same correct answer lands like a
      // landslide — damage multiplied, crits likelier, and a deep
      // crush can end the fight in one blow. Wrong answers still deal
      // zero: the show is earned by answering, not by stats alone.
      const crushing = battleCrush.gap >= 1;
      const critChance = Math.min(
        crushing ? 0.45 : 0.2,
        eff.spd * 0.006 + (lead.affection >= 50 ? 0.05 : 0) + (crushing ? 0.08 + battleCrush.gap * 0.05 : 0),
      );
      const crit = Math.random() < critChance;
      const raw = petAttack(lead) * quality * (crit ? 1.6 : 1) * battleCrush.damageMult;
      const dmg = Math.max(1, Math.round(raw * (100 / (100 + enemy.def * 3))));
      const oneShot = crushing && dmg >= enemy.maxHp;
      const nh = Math.max(0, enemyHp - dmg);
      setEnemyHp(nh);
      setHitFx({ side: "enemy", amount: dmg, crit, crush: crushing, key: Date.now() });
      const nc = correctCount + 1;
      setCorrectCount(nc);
      // Hint-skill questions teach the pet nothing and don't count as
      // mastered review — that is the skill's cost.
      if (mode === "review" && !revealed && !viaReveal && !skillUsed)
        masteredRef.current = [...masteredRef.current, q.id];
      if (!skillUsed && !viaReveal && q.mode !== "speed") {
        const met =
          q.mode === "listening"
            ? q.sentence.replace("___", q.options[q.answer] ?? "")
            : `${q.npc} ${q.options[q.answer] ?? ""}`;
        exposedRef.current = [...exposedRef.current, met];
      }
      setFeedback({
        correct: true,
        damage: dmg,
        taken: 0,
        rescued: false,
        crit,
        quality,
        hintCost: skillUsed || viaReveal,
        crushMult: battleCrush.damageMult,
        oneShot,
        title: oneShot
          ? "一招秒杀！王者归来，它连站稳的机会都没有！"
          : crushing
            ? crit
              ? "碾压暴击！它被打得怀疑人生！"
              : "碾压！这一招它根本接不住！"
            : crit
              ? "暴击！这一招打得它眼冒金星！"
              : quality >= 1.25
                ? "快而准，出招凌厉！"
                : quality >= 0.9
                  ? "答对了，出招成功！"
                  : "答对了，但这一招软绵绵的",
      });
      setQPhase("feedback");
      afterFeedback(nh, playerHp, nc);
    } else {
      markWrong(q);
      const rescued = skillKind === "rescue" && charges > 0;
      if (rescued) setCharges((c) => c - 1);
      const leadDef = effectiveStats(lead).def;
      // A trembling, outclassed enemy barely dares to counterattack.
      const taken = rescued
        ? 0
        : Math.max(
            1,
            Math.round(
              enemy.atk *
                (0.85 + Math.random() * 0.3) *
                (100 / (100 + leadDef * 4)) *
                battleCrush.takenMult,
            ),
          );
      const nh = Math.max(0, playerHp - taken);
      if (!rescued) {
        setPlayerHp(nh);
        setHitFx({ side: "player", amount: taken, crit: false, crush: false, key: Date.now() });
      }
      setFeedback({
        correct: false,
        damage: 0,
        taken,
        rescued,
        crit: false,
        quality: null,
        hintCost: skillUsed || rescued,
        crushMult: battleCrush.damageMult,
        oneShot: false,
        title: rescued
          ? "答错了不出招，但逆鳞替你挡下了反击！"
          : battleCrush.gap >= 1
            ? "答错了不出招（0 伤害）——但它吓得反击都软绵绵的"
            : "答错了不出招（0 伤害），对方反击！",
      });
      setQPhase("feedback");
      afterFeedback(enemyHp, nh, correctCount);
    }
  }

  function nextQuestion() {
    if (idx + 1 >= queue.length) return;
    setIdx(idx + 1);
    resetQuestion();
  }

  function answerChoice(i: number) {
    if (!q || q.mode === "speed" || qPhase !== "ask") return;
    resolveAnswer(i === q.answer);
  }

  function answerSpeed(timeout = false) {
    if (!q || q.mode !== "speed" || qPhase !== "ask") return;
    if (timeout) return resolveAnswer(false);
    const correct = checkSpeed(q, input);
    if (correct && !revealed && !skillUsed) {
      // You typed it beside your pet — it just learned this sentence.
      const phrase = input.replace(/\s+/g, " ").trim();
      if (phrase) {
        learnedRef.current = [...learnedRef.current, phrase];
        setSessionWords((prev) => [...new Set([...prev, ...extractWords(phrase)])]);
      }
    }
    resolveAnswer(correct);
  }

  // ---------- hint skills ----------
  const hasAudio = !!q && (q.mode === "listening" || (q.mode === "dialogue" && !!q.audio));
  const skillApplicable = (() => {
    if (!q || !skillKind || qPhase !== "ask") return false;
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
        return false; // passive
    }
  })();

  function useSkill() {
    if (!q || !lead || !tier || charges <= 0 || !skillApplicable) return;
    setSkillUsed(true);
    const kind = skillKind;
    if (kind === "gloss" || kind === "firstletter" || kind === "star") {
      if (kind !== "firstletter") {
        setGlossShown(
          q.mode === "speed" ? `关键词：${q.hintEn}` : q.glossZh,
        );
      }
      if (kind !== "gloss") {
        setLettersShown(letterPattern(q, tier.power));
      }
      setCharges((c) => c - 1);
    } else if (kind === "elim" && q.mode !== "speed") {
      const wrongIdx = q.options.map((_, i) => i).filter((i) => i !== q.answer);
      const chosen = shuffle(wrongIdx).slice(0, tier.power);
      setEliminated(new Set(chosen));
      setCharges((c) => c - 1);
    } else if (kind === "reveal") {
      setRevealed(true);
      setCharges((c) => c - 1);
      if (q.mode === "speed") {
        setInput(q.answers[0] ?? "");
        resolveAnswer(true, true);
      }
    } else if (kind === "time" && q.mode === "speed") {
      setTimeLeft((t) => t + tier.power);
      setTimeMax((t) => t + tier.power);
      setCharges((c) => c - 1);
    } else if (kind === "replay") {
      setFreePlays((f) => f + 1);
      setCharges((c) => c - 1);
    } else if (kind === "slow") {
      setSlowArmed(true);
      setCharges((c) => c - 1);
    }
  }

  // ================= SETUP =================
  if (phase === "setup") {
    return (
      <div className="flex flex-col gap-4">
        <section aria-label="选择战斗模式" className="grid gap-2">
          {(Object.keys(MODE_INFO) as (keyof typeof MODE_INFO)[]).map((m) => {
            const info = MODE_INFO[m];
            const Icon = info.icon;
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={active}
                className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--surface)]"
                    : "border-[var(--border)] bg-[var(--surface)]/60"
                }`}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent)]">
                  <Icon size={22} aria-hidden />
                </span>
                <span>
                  <span className="block font-bold">{info.label}</span>
                  <span className="block text-sm text-[var(--dim)]">{info.desc}</span>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMode("review")}
            disabled={wrongPool.length === 0}
            aria-pressed={mode === "review"}
            className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors disabled:opacity-45 ${
              mode === "review"
                ? "border-[var(--amber)] bg-[var(--surface)]"
                : "border-[var(--border)] bg-[var(--surface)]/60"
            }`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--amber)]/15 text-[var(--amber)]">
              <BookOpenCheck size={22} aria-hidden />
            </span>
            <span>
              <span className="block font-bold">错题复习战</span>
              <span className="block text-sm text-[var(--dim)]">
                {wrongPool.length > 0
                  ? `错题本里有 ${wrongPool.length} 道题，答对即出师`
                  : "错题本是空的，打几场战斗就会攒下错题"}
              </span>
            </span>
          </button>
        </section>

        <section aria-label="选择区域" className="rounded-2xl bg-[var(--surface)] p-3">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-bold">去哪个区域？</span>
            <span className="text-xs text-[var(--dim)]">
              难度自己选——变强不会把题目推难，只会给你更多选择
            </span>
          </div>
          <div className="mt-2 grid grid-cols-5 gap-1.5" role="group" aria-label="危险等级 D 到 S">
            {ZONES.map((z) => {
              const unlocked = zoneUnlocked(z, progress);
              const active = selectedZone === z.tier;
              const crushHere = lead ? crushState(lead, z.tier).gap >= 1 : false;
              return (
                <button
                  key={z.tier}
                  type="button"
                  onClick={() => setZonePick(z.tier)}
                  aria-pressed={active}
                  aria-label={`${z.rank} 级 ${z.name}${unlocked ? "" : "（未解锁）"}${crushHere && unlocked ? "（可碾压）" : ""}`}
                  className={`relative rounded-xl border-2 px-1 py-2 text-center transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/12"
                      : "border-[var(--border)] bg-[var(--panel)]"
                  } ${unlocked ? "" : "opacity-55"}`}
                >
                  <span className="font-display block text-xl leading-none font-bold">
                    {z.rank}
                  </span>
                  <span className="mt-1 block text-[11px] leading-tight font-semibold">
                    {z.name}
                  </span>
                  <span className="mt-0.5 flex h-4 items-center justify-center" aria-hidden>
                    {!unlocked ? (
                      <Lock size={13} className="text-[var(--dim)]" />
                    ) : crushHere ? (
                      <Crown size={14} className="text-[var(--amber)]" />
                    ) : z.tier === highestUnlocked ? (
                      <span className="rounded-full bg-[var(--coral)]/15 px-1 text-[10px] font-bold text-[var(--coral)]">
                        前线
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-[var(--dim)]">
            <Crown size={12} className="mr-0.5 inline text-[var(--amber)]" aria-hidden />
            = 出战宠物能碾压的旧区；「前线」= 当前最高已解锁区域，在那里获胜计入下一区解锁进度
          </p>
        </section>

        {lead && leadSpecies ? (
          <section aria-label="出战宠物" className="rounded-2xl bg-[var(--surface)] p-3">
            <div className="flex items-center gap-3">
              <PetImage speciesId={lead.speciesId} variant={lead.variant} size={72} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold">{leadSpecies.name}</span>
                  <VariantBadge variant={lead.variant} />
                  <span className="text-sm text-[var(--dim)]">Lv.{lead.level}</span>
                </div>
                <p className="text-sm text-[var(--dim)]">
                  {petName(lead) !== leadSpecies.name && <>「{petName(lead)}」· </>}
                  性格「{PERSONALITY_BY_ID[lead.personality]?.label}」· 生命 {effectiveStats(lead).hp} ·
                  攻击 {petAttack(lead)} · 防御 {effectiveStats(lead).def} · 速度 {effectiveStats(lead).spd} ·
                  魅力 {effectiveStats(lead).cha}
                </p>
                <p className="text-sm text-[var(--dim)]">
                  技能「{leadSpecies.skill.name}」：{tier?.note}
                </p>
                <p className="text-xs text-[var(--dim)]">
                  只有出战宠物的技能能在战斗中使用，按题目类型换宠物更划算。
                </p>
              </div>
            </div>
            <div className="mt-3">
              <SpeechBubble
                line={pickLine(
                  selectedCrush && selectedCrush.gap >= 1 && selectedUnlocked ? "crushCheer" : "cheer",
                  lead.id + new Date().getDate(),
                )}
                vocab={vocab}
                speciesId={lead.speciesId}
                variant={lead.variant}
                mode={lead.wornStage}
                suppressed={leadSuppressed}
                caption={
                  lead.wornStage !== null
                    ? `${leadSpecies.name} · 真实水平「${speechStage(lead.words.length).stage.label}」（会 ${lead.words.length} 个词），正佩戴成就「${SPEECH_STAGES[lead.wornStage]?.label}」${
                        leadSuppressed ? "，只能装作那个水平说话" : ""
                      }`
                    : `${leadSpecies.name} · ${speechStage(lead.words.length).stage.label}，会 ${lead.words.length} 个词——它只会说陪你时你打对过的英语`
                }
              />
            </div>
            <button
              type="button"
              onClick={onGoPets}
              className="mt-2 w-full rounded-xl bg-[var(--panel)] py-2 font-semibold text-[var(--accent)]"
            >
              更换出战宠物
            </button>
          </section>
        ) : (
          <p className="rounded-2xl bg-[var(--surface)] p-4 text-[var(--dim)]">
            你还没有宠物，先去孵化一颗蛋吧。
          </p>
        )}

        <section aria-label="区域详情" className="rounded-2xl bg-[var(--surface)] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display rounded-lg bg-[var(--coral)]/15 px-2 py-0.5 text-lg font-bold text-[var(--coral)]">
              {zone.rank} 级 · {zone.name}
            </span>
            {lead && (
              <span className="text-sm font-semibold">
                出战战力 {petPower(lead)}（约 {zoneInfo(leadPowerTier).rank} 级实力）
              </span>
            )}
            {!selectedUnlocked && (
              <span className="flex items-center gap-1 rounded-full bg-[var(--panel)] px-2 py-0.5 text-xs font-bold text-[var(--dim)]">
                <Lock size={12} aria-hidden /> 未解锁
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[var(--dim)]">{zone.desc}</p>
          <ul className="mt-1.5 grid gap-0.5 text-sm text-[var(--dim)]">
            <li>题目难度：{zone.questionDesc}</li>
            <li>
              野生宠物：{zone.poolDesc}（Lv.{zone.enemyLevel[0]}–{zone.enemyLevel[1]}），异色约{" "}
              {Math.round(zone.altChance * 100)}%、闪光约 {(zone.shinyChance * 100).toFixed(1)}%
            </li>
            <li>
              奖励预览：胜利星尘约{" "}
              <b className="text-[var(--amber)]">
                {Math.round(40 * zone.rewardMult)}–{Math.round(60 * zone.rewardMult)}
              </b>{" "}
              （×{zone.rewardMult.toFixed(2).replace(/0$/, "")}），宠物粮 {2 + Math.floor(selectedZone / 2)}，
              蛋 / 球 / 零食掉落率随区域提升
            </li>
          </ul>

          {lead && selectedUnlocked && selectedCrush && selectedCrush.gap >= 1 && (
            <p className="anim-pop mt-2 flex items-start gap-2 rounded-xl bg-[var(--amber)]/18 p-2.5 text-sm font-semibold" role="status">
              <Crown size={18} className="mt-0.5 shrink-0 text-[var(--amber)]" aria-hidden />
              <span>
                {selectedCrush.label}：{petName(lead)}的实力高出这个区域 {selectedCrush.gap} 级——
                答对伤害 ×{selectedCrush.damageMult}，敌人会发抖认怂、反击软绵绵
                {selectedCrush.gap >= 2 ? "，很可能一招秒杀" : ""}。
                题目以它学过的旧词为主，顺便把生疏词复习回来。奖励是基础档，爽和刷材料选这里。
              </span>
            </p>
          )}
          {lead && selectedUnlocked && selectedCrush && selectedCrush.gap === 0 && (
            <p className="mt-2 rounded-xl bg-[var(--panel)] p-2.5 text-sm font-semibold" role="status">
              势均力敌：这是和{petName(lead)}实力相当的区域，认真答题才能赢
              {selectedZone === highestUnlocked && upcoming
                ? `——在这里获胜计入「${upcoming.rank} 级 · ${upcoming.name}」的解锁进度。`
                : "。"}
            </p>
          )}
          {lead && selectedUnlocked && selectedCrush && selectedCrush.gap < 0 && (
            <p className="mt-2 rounded-xl bg-[var(--coral)]/12 p-2.5 text-sm font-semibold text-[var(--coral)]" role="status">
              越级挑战：这个区域高出{petName(lead)}实力 {-selectedCrush.gap} 级，敌人等级和题目都更狠，
              但奖励和稀有宠物也更好。打不过就先回低区练强再来——没人逼你现在打。
            </p>
          )}
          {!selectedUnlocked && zone.unlock && (
            <div className="mt-2 rounded-xl bg-[var(--panel)] p-2.5 text-sm">
              <p className="font-bold">
                解锁条件（任一达标即可）：图鉴 {zone.unlock.species} 种 / 任一宠物词汇{" "}
                {zone.unlock.vocab} 词 / 前线胜场 {zone.unlock.wins}
              </p>
              <UnlockProgress progress={progress} target={zone.unlock} />
            </div>
          )}
          {lead && lead.staleWords.length > 0 && (
            <p className="mt-2 text-sm font-semibold text-[var(--amber)]">
              {petName(lead)}有 {lead.staleWords.length} 个词生疏了（3 天没复现），说话会重新结巴——
              在战斗里答对含这些词的题（不用提示技能）就能恢复流利，碾压旧区时题目会优先带出这些词。
            </p>
          )}
        </section>

        <section aria-label="下一解锁目标" className="rounded-2xl bg-[var(--surface)] p-3">
          {upcoming && upcoming.unlock ? (
            <>
              <p className="text-sm">
                <span className="font-bold">下一解锁：{upcoming.rank} 级 · {upcoming.name}</span>
                <span className="text-[var(--dim)]">
                  {" "}——{upcoming.poolDesc}，胜利星尘 ×{upcoming.rewardMult.toFixed(2).replace(/0$/, "")}。
                  三条路任一达标就开：
                </span>
              </p>
              <UnlockProgress progress={progress} target={upcoming.unlock} />
            </>
          ) : (
            <p className="text-sm font-bold">
              全部区域已解锁——S 级传说之巅等你去征服，低区随时回来碾压。
            </p>
          )}
        </section>

        {mode !== "review" && (
          <p className="flex items-center gap-2 rounded-2xl bg-[var(--surface)] px-3 py-2.5 text-sm">
            <BallIcon size={24} />
            <span>
              打败野生宠物后可以扔咿呀球收服它（你有{" "}
              <b>{state.player.balls}</b> 颗
              {state.player.balls === 0 && (
                <span className="font-bold text-[var(--coral)]">，去补给站买几颗再来</span>
              )}
              ）。区域等级越高，遇到的宠物越稀有，异色和闪光概率也越高；低区只能刷到基础宠物和材料。
            </span>
          </p>
        )}
        <p className="rounded-2xl bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--dim)]">
          每场最多 10 道题：答对出招、答错挨反击。打空对方血条获胜；题目打完还没分出胜负，
          就按双方剩余生命比例判定（答对过半才算赢）——答对得越多，赢得越稳。
        </p>
        {setupError && (
          <p role="alert" className="text-sm font-semibold text-[var(--coral)]">
            {setupError}
          </p>
        )}
        <button
          type="button"
          onClick={startBattle}
          disabled={!lead || starting || !selectedUnlocked || (mode === "review" && wrongPool.length === 0)}
          className={`font-display flex items-center justify-center gap-2 rounded-2xl py-3.5 text-xl font-bold disabled:opacity-40 ${
            selectedCrush && selectedCrush.gap >= 1 && selectedUnlocked
              ? "bg-[var(--amber)] text-[#3a2703]"
              : "bg-[var(--accent)] text-[var(--on-accent)]"
          }`}
        >
          {selectedCrush && selectedCrush.gap >= 1 && selectedUnlocked ? (
            <Crown size={22} aria-hidden />
          ) : (
            <Swords size={22} aria-hidden />
          )}{" "}
          {starting
            ? "寻找野生宠物中…"
            : !selectedUnlocked
              ? `${zone.rank} 级区域未解锁`
              : selectedCrush && selectedCrush.gap >= 1
                ? `王者归来，去${zone.name}碾压！`
                : `去${zone.name}战斗`}
        </button>
      </div>
    );
  }

  // ================= CAPTURE =================
  if (phase === "capture" && enemy && lead) {
    const foeSpecies = SPECIES_BY_ID[enemy.speciesId];
    const lureReaction = lureSnackId
      ? snackReaction(enemy.speciesId, lureSnackId, null)
      : null;
    const rate = captureRate({
      rarity: enemy.rarity,
      variant: enemy.variant,
      correctCount,
      leadCha: effectiveStats(lead).cha,
      lure: lureReaction,
    });
    const inBall = throwState === "shaking" || (throwState === "done" && capturedPet !== null);
    const ownedSnacks = state.snacks.filter((sn) => sn.count > 0);
    return (
      <div className="flex flex-col gap-3">
        <section aria-label="收服" className="rounded-2xl bg-[var(--surface)] p-5 text-center">
          <h2 className="font-display text-2xl font-bold">
            野生的{foeSpecies?.name}被打败了！
          </h2>
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-sm text-[var(--dim)]">
            <span
              className="rounded-full px-2 py-0.5 text-xs font-bold"
              style={{ background: `${RARITY_COLOR[enemy.rarity]}33`, color: RARITY_COLOR[enemy.rarity] }}
            >
              {RARITY_LABEL[enemy.rarity]}
            </span>
            <VariantBadge variant={enemy.variant} />
            <span>Lv.{enemy.level} · 趁它晕乎乎的，扔咿呀球收服它</span>
          </p>

          <div className="relative mx-auto mt-4 flex h-44 items-center justify-center">
            {!inBall && (
              <div className={throwState === "throwing" ? "opacity-30 transition-opacity duration-500" : ""}>
                <div className="relative">
                  <PetImage speciesId={enemy.speciesId} variant={enemy.variant} size={140} />
                  <span className="anim-dizzy absolute top-1/2 left-1/2 -mt-2 -ml-2 text-[var(--amber)]" aria-hidden>
                    <Star size={16} fill="currentColor" />
                  </span>
                  <span className="anim-dizzy absolute top-1/2 left-1/2 -mt-2 -ml-2 text-[var(--accent)]" style={{ animationDelay: "-0.55s" }} aria-hidden>
                    <Sparkles size={14} />
                  </span>
                  <span className="anim-dizzy absolute top-1/2 left-1/2 -mt-2 -ml-2 text-[var(--coral)]" style={{ animationDelay: "-1.1s" }} aria-hidden>
                    <Star size={13} fill="currentColor" />
                  </span>
                </div>
              </div>
            )}
            {(throwState === "throwing" || inBall) && (
              <div
                className={`absolute ${
                  throwState === "throwing"
                    ? "anim-ball-throw"
                    : throwState === "shaking"
                      ? "anim-ball-shake"
                      : ""
                }`}
                role="img"
                aria-label={throwState === "shaking" ? "咿呀球在摇晃" : "咿呀球"}
              >
                <BallIcon size={84} />
              </div>
            )}
          </div>

          {captureMsg && (
            <p className="anim-pop mt-1 font-bold" role="status">
              {captureMsg}
            </p>
          )}

          {capturedPet && (
            <div className="anim-pop mx-auto mt-3 max-w-sm rounded-2xl bg-[var(--panel)] p-3 text-left">
              <div className="flex items-center gap-3">
                <PetImage speciesId={capturedPet.speciesId} variant={capturedPet.variant} size={64} bob />
                <div>
                  <p className="font-display text-lg font-bold">
                    {foeSpecies?.name} <span className="text-sm text-[var(--dim)]">Lv.{capturedPet.level}</span>
                  </p>
                  <p className="text-xs text-[var(--dim)]">
                    性格「{PERSONALITY_BY_ID[capturedPet.personality]?.label}」· 最爱吃
                    {SNACK_BY_ID[capturedPet.favSnack]?.name} · 还不会说英语，去宠物页教它
                  </p>
                </div>
              </div>
              <div className="mt-2">
                <PetStats pet={capturedPet} compact />
              </div>
            </div>
          )}

          {!captureOver && (
            <>
              <div className="mx-auto mt-4 max-w-sm text-left">
                <p className="text-sm font-bold">
                  投喂诱饵（可选）
                  <span className="ml-1 font-medium text-[var(--dim)]">
                    它爱吃的零食能大幅提高收服率
                  </span>
                </p>
                {ownedSnacks.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    背包里没有零食。补给站有卖，打赢战斗也会掉。
                  </p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="选择诱饵零食">
                    {ownedSnacks.map((sn) => {
                      const snack = SNACK_BY_ID[sn.snackId];
                      if (!snack) return null;
                      const active = lureSnackId === sn.snackId;
                      return (
                        <button
                          key={sn.snackId}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLureSnackId(active ? null : sn.snackId)}
                          className={`rounded-full border-2 px-2.5 py-1 text-sm font-semibold ${
                            active
                              ? "border-[var(--amber)] bg-[var(--amber)]/20"
                              : "border-transparent bg-[var(--panel)]"
                          }`}
                        >
                          {snack.name} ×{sn.count}
                        </button>
                      );
                    })}
                  </div>
                )}
                {lureSnackId && (
                  <p className="mt-1.5 text-sm" role="status">
                    {lureReaction === "like" &&
                      "它鼻子动了动，眼睛都亮了——这正是它爱吃的！（若是它最爱的那款，收服率还会更高）"}
                    {lureReaction === "dislike" && "它嫌弃地扭开头……这款它讨厌，收服率会降低。"}
                    {lureReaction === "neutral" && "它闻了闻，没什么特别反应。"}
                  </p>
                )}
              </div>

              <p className="mt-4 text-sm text-[var(--dim)]">
                收服率约{" "}
                <b className="font-display text-xl text-[var(--accent)]">{rate}%</b>
                {lureReaction === "like" && " 起"} · 咿呀球还剩{" "}
                <b className="text-[var(--text)]">{ballsLeft}</b> 颗
              </p>
              {ballsLeft > 0 ? (
                <button
                  type="button"
                  onClick={throwBall}
                  disabled={throwState === "throwing" || throwState === "shaking"}
                  className="font-display mx-auto mt-2 flex items-center gap-2 rounded-2xl bg-[var(--amber)] px-8 py-3 text-xl font-bold text-[#3a2703] disabled:opacity-50"
                >
                  <BallIcon size={26} />
                  {throwState === "throwing" || throwState === "shaking" ? "摇晃中……" : "扔咿呀球！"}
                </button>
              ) : (
                <p className="mt-2 font-bold text-[var(--coral)]">
                  咿呀球用完了！去补给站买几颗，下次别让它跑了。
                </p>
              )}
            </>
          )}

          <button
            type="button"
            onClick={giveUpCapture}
            disabled={throwState === "throwing" || throwState === "shaking"}
            className="mx-auto mt-3 block rounded-xl bg-[var(--panel)] px-5 py-2.5 font-bold disabled:opacity-40"
          >
            {capturedPet ? "查看战果" : captureOver ? "查看战果" : "放它走，查看战果"}
          </button>
        </section>
        {capturedPet &&
          state.pets.some(
            (pet) => pet.speciesId === capturedPet.speciesId && pet.id !== capturedPet.id,
          ) && (
            <PetCompare
              left={capturedPet}
              candidates={state.pets.filter(
                (pet) => pet.speciesId === capturedPet.speciesId && pet.id !== capturedPet.id,
              )}
              leftLabel="新收服的"
              rightLabel="已有的"
              onResolved={setCompareOutcome}
              onDone={giveUpCapture}
              doneLabel="查看战果"
            />
          )}
      </div>
    );
  }

  // ================= RESULT =================
  if (phase === "result") {
    const won = resultRef.current.won;
    return (
      <div className="anim-pop flex flex-col items-center gap-4 rounded-2xl bg-[var(--surface)] p-6 text-center">
        {lead && (
          <PetImage speciesId={lead.speciesId} variant={lead.variant} size={110} bob={won} />
        )}
        <h2 className="font-display text-3xl font-bold">
          {won ? (battleCrush.gap >= 1 ? "碾压胜利！" : "胜利！") : "败下阵来"}
        </h2>
        {finish.data?.unlockedZone != null && (
          <p className="anim-pop flex items-center gap-2 rounded-2xl bg-[var(--amber)] px-4 py-2.5 font-display text-lg font-bold text-[#3a2703]" role="status">
            <Sparkles size={20} aria-hidden />
            新区域解锁：{zoneInfo(finish.data.unlockedZone).rank} 级 ·{" "}
            {zoneInfo(finish.data.unlockedZone).name}！
            <span className="text-sm font-semibold">
              {zoneInfo(finish.data.unlockedZone).poolDesc}
            </span>
          </p>
        )}
        {lead && (
          <div className="w-full max-w-sm text-left">
            <SpeechBubble
              line={pickLine(
                won ? (battleCrush.gap >= 1 ? "crush" : "victory") : "defeat",
                correctCount,
              )}
              vocab={new Set([...vocab, ...(finish.data?.newWords ?? [])])}
              speciesId={lead.speciesId}
              variant={lead.variant}
              mode={lead.wornStage}
              suppressed={isSuppressed(
                lead.wornStage,
                new Set([...vocab, ...(finish.data?.newWords ?? [])]).size,
              )}
            />
          </div>
        )}
        <p className="text-[var(--dim)]">
          本场答对 {correctCount} 题{mode === "review" ? `，出师 ${masteredRef.current.length} 道错题` : ""}
        </p>
        {capturedPet && compareOutcome?.kind !== "kept_right" && (
          <p className="anim-pop flex items-center gap-2 rounded-full bg-[var(--amber)]/20 px-3 py-1.5 text-sm font-bold text-[var(--amber)]" role="status">
            <BallIcon size={20} />
            新伙伴 {SPECIES_BY_ID[capturedPet.speciesId]?.name}（
            {PERSONALITY_BY_ID[capturedPet.personality]?.label}）已加入队伍，去宠物页看看它
            {compareOutcome?.kind === "kept_left" &&
              `，放生旧的换回 ${compareOutcome.shardsGained} 块碎片`}
          </p>
        )}
        {capturedPet && compareOutcome?.kind === "kept_right" && (
          <p className="anim-pop rounded-full bg-[var(--panel)] px-3 py-1.5 text-sm font-bold" role="status">
            对比后留下了已有的那只，新收服的放生换回 {compareOutcome.shardsGained} 块碎片
          </p>
        )}
        {finish.data?.frontierWin && finish.data.unlockedZone == null && upcoming && (
          <p className="anim-pop rounded-full bg-[var(--coral)]/15 px-3 py-1.5 text-sm font-bold text-[var(--coral)]" role="status">
            前线胜场 +1（累计 {state.player.battlesWon}）——离「{upcoming.rank} 级 · {upcoming.name}」更近了
          </p>
        )}
        {finish.data && finish.data.revivedWords.length > 0 && (
          <p className="anim-pop rounded-full bg-[var(--mint)]/20 px-3 py-1.5 text-sm font-bold text-[var(--mint)]" role="status">
            生疏词恢复流利：{finish.data.revivedWords.slice(0, 6).join("、")}
            {finish.data.revivedWords.length > 6 ? "…" : ""}
          </p>
        )}
        {finish.data && finish.data.newWords.length > 0 && leadSpecies && (
          <p className="anim-pop rounded-full bg-[var(--accent)]/15 px-3 py-1.5 text-sm font-bold text-[var(--accent)]" role="status">
            {leadSpecies.name}学会了 {finish.data.newWords.length} 个新词：
            {finish.data.newWords.slice(0, 6).join("、")}
            {finish.data.newWords.length > 6 ? "…" : ""}
          </p>
        )}
        {finish.isPending && <p className="text-[var(--dim)]">结算中…</p>}
        {finish.data && (
          <div className="anim-pop flex flex-wrap items-center justify-center gap-2" role="status">
            <span className="rounded-full bg-[var(--amber)]/20 px-3 py-1.5 font-bold text-[var(--amber)]">
              星尘 +{finish.data.rewards.stardust}
            </span>
            <span className="rounded-full bg-[var(--mint)]/20 px-3 py-1.5 font-bold text-[var(--mint)]">
              宠物粮 +{finish.data.rewards.feed}
            </span>
            {finish.data.rewards.eggDropped && (
              <span className="rounded-full bg-[var(--accent)]/20 px-3 py-1.5 font-bold text-[var(--accent)]">
                掉落精灵蛋 +1！
              </span>
            )}
            {finish.data.rewards.ballDropped && (
              <span className="flex items-center gap-1 rounded-full bg-[var(--amber)]/20 px-3 py-1.5 font-bold text-[var(--amber)]">
                <BallIcon size={18} /> 掉落咿呀球 +1！
              </span>
            )}
            {finish.data.rewards.snackDropped && (
              <span className="rounded-full bg-[var(--mint)]/20 px-3 py-1.5 font-bold text-[var(--mint)]">
                掉落零食「{SNACK_BY_ID[finish.data.rewards.snackDropped]?.name}」+1
              </span>
            )}
          </div>
        )}
        {finish.isError && (
          <div>
            <p className="text-[var(--coral)]">奖励结算失败，网络可能不稳。</p>
            <button
              type="button"
              onClick={() => {
                finishedRef.current = false;
                settleBattle(resultRef.current.won, correctCount);
              }}
              className="mt-2 rounded-xl bg-[var(--panel)] px-4 py-2 font-semibold"
            >
              重试结算
            </button>
          </div>
        )}
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={() => setPhase("setup")}
            className="flex-1 rounded-2xl bg-[var(--panel)] py-3 font-bold"
          >
            返回备战
          </button>
          <button
            type="button"
            onClick={startBattle}
            className="flex-1 rounded-2xl bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]"
          >
            再来一场
          </button>
        </div>
      </div>
    );
  }

  // ================= FIGHT =================
  if (!q || !enemy || !lead || !leadSpecies) return null;
  const enemySpecies = SPECIES_BY_ID[enemy.speciesId];

  return (
    <div className="flex flex-col gap-3">
      {/* arena */}
      <section aria-label="战斗场地" className="rounded-2xl bg-[var(--surface)] p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col items-center gap-1">
            <div
              className={
                hitFx?.side === "enemy"
                  ? "anim-shake"
                  : battleCrush.gap >= 1 && enemyHp > 0
                    ? "anim-tremble"
                    : ""
              }
              key={hitFx?.side === "enemy" ? hitFx.key : "e"}
            >
              <PetImage speciesId={enemy.speciesId} variant={enemy.variant} size={92} />
            </div>
            <span className="flex flex-wrap items-center justify-center gap-1 text-sm font-bold">
              野生的{enemySpecies?.name} <span className="text-[var(--dim)]">Lv.{enemy.level}</span>
              <span className="rounded-full bg-[var(--coral)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--coral)]">
                {zoneInfo(enemy.zoneTier).rank} 级 · {zoneInfo(enemy.zoneTier).name}
              </span>
              {battleCrush.gap >= 1 && (
                <span className="flex items-center gap-0.5 rounded-full bg-[var(--amber)]/25 px-1.5 py-0.5 text-[10px] font-bold text-[var(--amber)]">
                  <Crown size={11} aria-hidden /> {battleCrush.label} ×{battleCrush.damageMult}
                </span>
              )}
              {enemy.encounterId !== null && (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ background: `${RARITY_COLOR[enemy.rarity]}33`, color: RARITY_COLOR[enemy.rarity] }}
                >
                  {RARITY_LABEL[enemy.rarity]}
                </span>
              )}
              <VariantBadge variant={enemy.variant} />
            </span>
            <HpBar value={enemyHp} max={enemy.maxHp} color="var(--coral)" label={`敌方生命 ${enemyHp}/${enemy.maxHp}`} />
            {battleCrush.gap >= 1 && enemyHp > 0 && (
              <p className="max-w-36 text-center text-xs font-semibold text-[var(--dim)]" role="status">
                「{pickCowardLine(enemy.encounterId ?? idx * 7 + correctCount)}」
              </p>
            )}
          </div>
          <span className="font-display pt-8 text-2xl font-bold text-[var(--dim)]">VS</span>
          <div className="flex flex-col items-center gap-1">
            <div className={hitFx?.side === "player" ? "anim-shake" : ""} key={hitFx?.side === "player" ? hitFx.key : "p"}>
              <PetImage speciesId={lead.speciesId} variant={lead.variant} size={92} />
            </div>
            <span className="text-sm font-bold">
              {petName(lead)} <span className="text-[var(--dim)]">Lv.{lead.level}</span>
            </span>
            <HpBar value={playerHp} max={playerMaxHp} color="var(--mint)" label={`我方生命 ${playerHp}/${playerMaxHp}`} />
          </div>
        </div>
        <div className="relative h-0">
          {hitFx && (
            <span
              key={hitFx.key}
              className={`${
                hitFx.crush ? "anim-crush text-4xl" : hitFx.crit ? "anim-crit text-2xl" : "anim-float-up text-2xl"
              } font-display absolute -top-24 font-bold ${
                hitFx.side === "enemy" ? "left-6 text-[var(--amber)]" : "right-6 text-[var(--coral)]"
              }`}
            >
              {hitFx.crush
                ? `碾压 -${hitFx.amount}!`
                : hitFx.crit
                  ? `暴击 -${hitFx.amount}`
                  : `-${hitFx.amount}`}
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="w-16" />
          <p className="text-center text-sm text-[var(--dim)]">
            第 {idx + 1} / {queue.length} 题 · 已答对 {correctCount} 题
          </p>
          <button
            type="button"
            onClick={fleeBattle}
            className="flex w-16 items-center justify-end gap-1 text-sm font-semibold text-[var(--dim)]"
          >
            <Flag size={14} aria-hidden /> 逃跑
          </button>
        </div>
      </section>

      {/* question card */}
      <section aria-label="题目" className="rounded-2xl bg-[var(--surface)] p-4">
        <QuestionBody
          q={q}
          eliminated={eliminated}
          revealed={revealed}
          qPhase={qPhase}
          onChoice={answerChoice}
          input={input}
          setInput={setInput}
          onSubmitSpeed={() => answerSpeed(false)}
          timeLeft={timeLeft}
          timeMax={timeMax}
          plays={plays}
          freePlays={freePlays}
          slowArmed={slowArmed}
          onPlay={playAudio}
          hideScene={zoneInfo(battleTier).hideScene}
          playbackRate={zoneInfo(battleTier).playbackRate}
        />
        {(glossShown || lettersShown) && (
          <div className="anim-pop mt-3 flex flex-col gap-1 rounded-xl bg-[var(--accent)]/12 p-3 text-sm" role="status">
            {lettersShown && (
              <p>
                <Lightbulb size={14} className="mr-1 inline" aria-hidden />
                答案轮廓：<span className="font-display text-base font-bold tracking-wider">{lettersShown}</span>
              </p>
            )}
            {glossShown && <p>释义提示：{glossShown}</p>}
          </div>
        )}
        {qPhase === "feedback" && feedback && (
          <div
            className={`anim-pop mt-3 rounded-xl p-3 ${feedback.correct ? "bg-[var(--mint)]/15" : "bg-[var(--coral)]/12"}`}
            role="status"
          >
            <p className="font-bold">{feedback.title}</p>
            {feedback.correct && feedback.quality !== null && lead && (
              <p className="mt-0.5 text-sm text-[var(--dim)]">
                答题质量 ×{feedback.quality.toFixed(2)}
                {feedback.crushMult > 1 && (
                  <>
                    {" "}× 碾压 ×{feedback.crushMult}
                  </>
                )}
                ：攻击 {petAttack(lead)} 被放大为 {feedback.damage} 点伤害
                {feedback.crushMult > 1
                  ? "（变强之后回旧区，就是这个排面）"
                  : "（答得越快越准，放大得越多）"}
              </p>
            )}
            {feedback.hintCost && (
              <p className="mt-0.5 text-sm font-semibold text-[var(--amber)]">
                用了提示技能：本题的英文不计入宠物学习，生疏词也不会被刷新
              </p>
            )}
            {lead && (
              <div className="mt-2">
                <SpeechBubble
                  line={pickLine(
                    feedback.correct
                      ? battleCrush.gap >= 1
                        ? "crush"
                        : "praise"
                      : "comfort",
                    idx + (feedback.correct ? 0 : 1),
                  )}
                  vocab={vocab}
                  speciesId={lead.speciesId}
                  variant={lead.variant}
                  avatarSize={40}
                  mode={lead.wornStage}
                  suppressed={leadSuppressed}
                />
              </div>
            )}
            {!feedback.correct && (
              <p className="mt-1 text-sm">
                正确答案：<CorrectAnswer q={q} />
              </p>
            )}
            <p className="mt-1 text-sm text-[var(--dim)]">{q.explain}</p>
            {pendingEnd !== null && enemy && enemyHp > 0 && playerHp > 0 && (
              <p className="mt-1 text-sm font-semibold">
                题目打完了，按剩余生命判定：它还剩 {Math.round((enemyHp / enemy.maxHp) * 100)}%，
                你还剩 {Math.round((playerHp / Math.max(1, playerMaxHp)) * 100)}%，
                本场答对 {correctCount}/{queue.length} 题——
                {pendingEnd
                  ? "你赢了！"
                  : correctCount * 2 <= queue.length
                    ? "判定获胜需要答对过半，它守住了。"
                    : "它守住了。"}
              </p>
            )}
            {pendingEnd === null ? (
              <button
                type="button"
                onClick={nextQuestion}
                className="mt-2 w-full rounded-xl bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]"
              >
                下一题
              </button>
            ) : pendingEnd && canCapture ? (
              <button
                type="button"
                onClick={() => setPhase("capture")}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--amber)] py-2.5 font-bold text-[#3a2703]"
              >
                <BallIcon size={22} /> 它被打败了——去收服它！
              </button>
            ) : (
              <button
                type="button"
                onClick={() => settleBattle(pendingEnd, correctCount)}
                className="mt-2 w-full rounded-xl bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]"
              >
                查看战果
              </button>
            )}
          </div>
        )}
      </section>

      {/* skill bar */}
      {qPhase === "ask" && (
        <section aria-label="宠物技能" className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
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
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--amber)] px-3 py-2.5 font-bold text-[#3a2703] disabled:opacity-40"
            >
              {skillKind === "time" ? <Hourglass size={17} aria-hidden /> : skillKind === "slow" ? <Turtle size={17} aria-hidden /> : <Lightbulb size={17} aria-hidden />}
              {leadSpecies.skill.name} · 剩 {charges} 次
              {!skillApplicable && <span className="text-xs font-medium">（本题不可用）</span>}
            </button>
          )}
          </div>
          <p className="text-center text-xs text-[var(--dim)]">
            提示技能的代价：用了提示的题，英文不计入宠物学习（生疏词也不刷新）
          </p>
        </section>
      )}
    </div>
  );
}

// Three unlock paths toward a zone, each with its own progress bar.
function UnlockProgress({
  progress,
  target,
}: {
  progress: Progress;
  target: { species: number; vocab: number; wins: number };
}) {
  const rows = [
    { label: "图鉴收集", cur: progress.speciesCollected, max: target.species, unit: "种" },
    { label: "宠物词汇量", cur: progress.bestVocab, max: target.vocab, unit: "词" },
    { label: "前线胜场", cur: progress.battlesWon, max: target.wins, unit: "胜" },
  ];
  return (
    <div className="mt-2 grid gap-1.5">
      {rows.map((r) => {
        const done = r.cur >= r.max;
        const pct = Math.min(100, (r.cur / Math.max(1, r.max)) * 100);
        return (
          <div key={r.label} className="flex items-center gap-2 text-sm">
            <span className="w-20 shrink-0 font-semibold">{r.label}</span>
            <span
              className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]"
              role="img"
              aria-label={`${r.label} ${r.cur}/${r.max} ${r.unit}`}
            >
              <span
                className="block h-full rounded-full transition-all"
                style={{ width: `${pct}%`, background: done ? "var(--mint)" : "var(--accent)" }}
              />
            </span>
            <span className={`w-16 shrink-0 text-right font-semibold ${done ? "text-[var(--mint)]" : "text-[var(--dim)]"}`}>
              {r.cur}/{r.max} {r.unit}
              {done ? " ✓" : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function HpBar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="w-32" role="img" aria-label={label}>
      <div className="h-3 overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <p className="mt-0.5 text-center text-xs font-semibold text-[var(--dim)]">
        {value} / {max}
      </p>
    </div>
  );
}

function CorrectAnswer({ q }: { q: AnyQ }) {
  if (q.mode === "speed") return <span className="font-display font-bold">{q.answers[0]}</span>;
  return <span className="font-bold">{q.options[q.answer]}</span>;
}

function letterPattern(q: AnyQ, power: number): string {
  const target = q.mode === "speed" ? (q.answers[0] ?? "") : (q.options[q.answer] ?? "");
  return target
    .split(" ")
    .map((w) => {
      const shown = w.slice(0, power);
      return shown + "·".repeat(Math.max(0, w.length - power));
    })
    .join(" ");
}

function QuestionBody(props: {
  q: AnyQ;
  eliminated: Set<number>;
  revealed: boolean;
  qPhase: "ask" | "feedback";
  onChoice: (i: number) => void;
  input: string;
  setInput: (v: string) => void;
  onSubmitSpeed: () => void;
  timeLeft: number;
  timeMax: number;
  plays: number;
  freePlays: number;
  slowArmed: boolean;
  onPlay: () => void;
  hideScene: boolean;
  playbackRate: number;
}) {
  const { q } = props;
  if (q.mode === "speed") return <SpeedBody {...props} q={q} />;
  if (q.mode === "listening") return <ListeningBody {...props} q={q} />;
  return <DialogueBody {...props} q={q} />;
}

function PlayButton({
  plays,
  freePlays,
  slowArmed,
  onPlay,
  label,
  playbackRate = 1,
}: {
  plays: number;
  freePlays: number;
  slowArmed: boolean;
  onPlay: () => void;
  label: string;
  playbackRate?: number;
}) {
  const freeLeft = Math.max(0, 2 + freePlays - plays);
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={onPlay}
        aria-label={label}
        className="font-display flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-lg font-bold text-[var(--on-accent)]"
      >
        {slowArmed ? <Turtle size={20} aria-hidden /> : <Play size={20} aria-hidden />}
        {slowArmed ? "慢速播放" : plays === 0 ? "播放" : "重听"}
      </button>
      <p className="text-xs text-[var(--dim)]">
        已播放 {plays} 次 · {freeLeft > 0 ? `还有 ${freeLeft} 次不扣伤害` : "再听将降低本题伤害"}
        {playbackRate > 1 && ` · 本区语速 ×${playbackRate.toFixed(2)}`}
      </p>
    </div>
  );
}

function Options(props: {
  q: ListeningQ | DialogueQ;
  eliminated: Set<number>;
  revealed: boolean;
  qPhase: "ask" | "feedback";
  onChoice: (i: number) => void;
}) {
  const { q } = props;
  return (
    <div className="mt-3 grid gap-2">
      {q.options.map((opt, i) => {
        const isOut = props.eliminated.has(i);
        const isAnswer = i === q.answer;
        const showState = props.qPhase === "feedback" || (props.revealed && isAnswer);
        return (
          <button
            key={i}
            type="button"
            disabled={isOut || props.qPhase !== "ask"}
            onClick={() => props.onChoice(i)}
            className={`rounded-xl border-2 px-3 py-2.5 text-left font-medium transition-colors ${
              isOut
                ? "border-[var(--border)] text-[var(--dim)] line-through opacity-45"
                : showState && isAnswer
                  ? "border-[var(--mint)] bg-[var(--mint)]/15"
                  : "border-[var(--border)] bg-[var(--panel)]"
            }`}
          >
            <span className="font-display mr-2 font-bold text-[var(--dim)]">
              {"ABCD"[i]}
            </span>
            {opt}
            {props.revealed && isAnswer && props.qPhase === "ask" && (
              <span className="ml-2 text-sm font-bold text-[var(--mint)]">← 天启所指</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function ListeningBody(props: {
  q: ListeningQ;
  eliminated: Set<number>;
  revealed: boolean;
  qPhase: "ask" | "feedback";
  onChoice: (i: number) => void;
  plays: number;
  freePlays: number;
  slowArmed: boolean;
  onPlay: () => void;
  playbackRate: number;
}) {
  const { q } = props;
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 font-bold">
        <Volume2 size={18} className="text-[var(--accent)]" aria-hidden />
        {q.kind === "fill" ? "听句子，补上被吞掉的词" : "听句子，选出它的意思"}
      </p>
      <PlayButton plays={props.plays} freePlays={props.freePlays} slowArmed={props.slowArmed} onPlay={props.onPlay} label="播放听力句子" playbackRate={props.playbackRate} />
      <p className="font-display mt-3 text-center text-lg font-semibold">
        {q.kind === "fill" ? (
          q.sentence
        ) : props.qPhase === "feedback" ? (
          q.sentence
        ) : (
          <span className="text-[var(--dim)]">· · · · · · · · · ·</span>
        )}
      </p>
      <Options q={q} eliminated={props.eliminated} revealed={props.revealed} qPhase={props.qPhase} onChoice={props.onChoice} />
    </div>
  );
}

function DialogueBody(props: {
  q: DialogueQ;
  eliminated: Set<number>;
  revealed: boolean;
  qPhase: "ask" | "feedback";
  onChoice: (i: number) => void;
  plays: number;
  freePlays: number;
  slowArmed: boolean;
  onPlay: () => void;
  hideScene: boolean;
  playbackRate: number;
}) {
  const { q } = props;
  return (
    <div>
      {props.hideScene && props.qPhase === "ask" ? (
        <p className="mb-2 text-sm font-semibold text-[var(--coral)]">
          高等级区域：场景提示已关闭，靠英文判断对方在说什么
        </p>
      ) : (
        <p className="mb-2 text-sm text-[var(--dim)]">{q.sceneZh}</p>
      )}
      <div className="rounded-2xl rounded-tl-md bg-[var(--panel)] p-3">
        <p className="font-display text-lg font-semibold">{q.npc}</p>
      </div>
      {q.audio && (
        <div className="mt-3">
          <PlayButton plays={props.plays} freePlays={props.freePlays} slowArmed={props.slowArmed} onPlay={props.onPlay} label="播放对方的话" playbackRate={props.playbackRate} />
        </div>
      )}
      <p className="mt-3 font-bold">你怎么回应？</p>
      <Options q={q} eliminated={props.eliminated} revealed={props.revealed} qPhase={props.qPhase} onChoice={props.onChoice} />
    </div>
  );
}

function SpeedBody(props: {
  q: SpeedQ;
  input: string;
  setInput: (v: string) => void;
  onSubmitSpeed: () => void;
  timeLeft: number;
  timeMax: number;
  qPhase: "ask" | "feedback";
}) {
  const { q } = props;
  const pct = Math.max(0, Math.min(100, (props.timeLeft / Math.max(1, props.timeMax)) * 100));
  const urgent = props.timeLeft <= 10 && props.qPhase === "ask";
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <p className="font-bold">用英文说出这句话</p>
        <span className={`font-display text-xl font-bold ${urgent ? "text-[var(--coral)]" : "text-[var(--accent)]"}`} aria-label={`剩余 ${props.timeLeft.toFixed(0)} 秒`}>
          {formatCountdown(props.timeLeft)}
        </span>
      </div>
      <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
        <div
          className="h-full rounded-full transition-[width] duration-100"
          style={{ width: `${pct}%`, background: urgent ? "var(--coral)" : "var(--accent)" }}
        />
      </div>
      <p className="font-display mb-3 text-center text-2xl font-bold">{q.zh}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmitSpeed();
        }}
        className="flex gap-2"
      >
        <label className="sr-only" htmlFor="speed-answer">输入英文答案</label>
        <input
          id="speed-answer"
          value={props.input}
          onChange={(e) => props.setInput(e.target.value)}
          disabled={props.qPhase !== "ask"}
          autoComplete="off"
          autoCapitalize="none"
          placeholder="Type in English…"
          className="min-w-0 flex-1 rounded-xl border-2 border-[var(--border)] bg-[var(--panel)] px-3 py-2.5 text-lg"
        />
        <button
          type="submit"
          disabled={props.qPhase !== "ask" || !props.input.trim()}
          className="font-display rounded-xl bg-[var(--accent)] px-4 py-2.5 text-lg font-bold text-[var(--on-accent)] disabled:opacity-40"
        >
          出招
        </button>
      </form>
    </div>
  );
}
