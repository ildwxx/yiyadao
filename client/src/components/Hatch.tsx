import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Egg, Sparkles, Store } from "lucide-react";
import { api, type ApiResponse } from "../api";
import { BALL_PRICE, EGG_COST, PERSONALITY_BY_ID, PITY, RARITY_COLOR, RARITY_LABEL, SNACKS, SNACK_BY_ID, SPECIES_BY_ID, VARIANT_LABEL, fluentWords } from "../data/game";
import { PetImage } from "./PetImage";
import { BallIcon, DietLine, PetStats } from "./PetStats";
import { SpeechBubble } from "./SpeechBubble";
import { PetCompare } from "./PetCompare";
import { isSuppressed, pickLine } from "../data/speech";

type GameState = ApiResponse<typeof api, "getState">;
type HatchResult = ApiResponse<typeof api, "hatch">;

export function Hatch({ state }: { state: GameState }) {
  const queryClient = useQueryClient();
  const [anim, setAnim] = useState<"idle" | "cracking" | "revealed">("idle");
  const [result, setResult] = useState<HatchResult | null>(null);
  const [error, setError] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  const hatch = useMutation({
    mutationFn: () => api.hatch({}),
    onError: (e) => {
      setError(e.message);
      setAnim("idle");
    },
    onSuccess: (data) => {
      setResult(data);
      timerRef.current = setTimeout(() => setAnim("revealed"), 850);
    },
    onSettled: invalidate,
  });
  const buyBall = useMutation({
    mutationFn: () => api.buyBall({}),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });
  const buySnack = useMutation({
    mutationFn: (snackId: string) => api.buySnack({ snackId }),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });
  const buy = useMutation({
    mutationFn: () => api.buyEgg({}),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const { player } = state;
  const doHatch = () => {
    setError("");
    setResult(null);
    setAnim("cracking");
    hatch.mutate();
  };

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="孵化" className="flex flex-col items-center rounded-2xl bg-[var(--surface)] px-4 py-6">
        {anim !== "revealed" || !result ? (
          <>
            <div
              className={anim === "cracking" ? "anim-crack" : "anim-egg"}
              role="img"
              aria-label="一颗精灵蛋"
              style={{
                width: 130,
                height: 165,
                borderRadius: "50% 50% 50% 50% / 58% 58% 42% 42%",
                background:
                  "radial-gradient(circle at 32% 28%, #cfc2ff 0%, #8f73ff 38%, #5b3df0 72%, #3d2f7a 100%)",
                boxShadow: "inset -14px -18px 30px rgba(0,0,0,0.35), 0 12px 28px rgba(124,92,255,0.4)",
                position: "relative",
              }}
            >
              <span
                aria-hidden
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "inherit",
                  background:
                    "radial-gradient(circle at 70% 62%, rgba(255,255,255,0.35) 0 10px, transparent 11px), radial-gradient(circle at 30% 55%, rgba(255,201,61,0.5) 0 7px, transparent 8px), radial-gradient(circle at 55% 30%, rgba(123,227,255,0.45) 0 6px, transparent 7px)",
                }}
              />
            </div>
            <p className="mt-4 text-[var(--dim)]">
              你有 <b className="text-[var(--text)]">{player.eggs}</b> 颗精灵蛋
            </p>
            <button
              type="button"
              onClick={doHatch}
              disabled={player.eggs < 1 || anim === "cracking"}
              className="font-display mt-2 flex items-center gap-2 rounded-2xl bg-[var(--accent)] px-8 py-3 text-xl font-bold text-[var(--on-accent)] disabled:opacity-40"
            >
              <Egg size={22} aria-hidden /> {anim === "cracking" ? "孵化中…" : "孵化！"}
            </button>
            <button
              type="button"
              onClick={() => buy.mutate()}
              disabled={buy.isPending || player.stardust < EGG_COST}
              className="mt-2 rounded-xl bg-[var(--panel)] px-4 py-2 font-semibold text-[var(--accent)] disabled:opacity-40"
            >
              用 {EGG_COST} 星尘买一颗蛋（现有 {player.stardust}）
            </button>
          </>
        ) : (
          <div className="anim-pop flex flex-col items-center text-center" role="status">
            <PetImage speciesId={result.speciesId} variant={result.variant} size={170} bob />
            <h3 className="font-display mt-2 text-3xl font-bold">
              {SPECIES_BY_ID[result.speciesId]?.name}
            </h3>
            <p className="mt-1 flex items-center gap-2">
              <span
                className="rounded-full px-2 py-0.5 text-xs font-bold"
                style={{
                  background: `${RARITY_COLOR[result.rarity]}33`,
                  color: RARITY_COLOR[result.rarity],
                }}
              >
                {RARITY_LABEL[result.rarity]}
              </span>
              <span className="font-bold">
                {result.variant >= 2 && <Sparkles size={14} className="mr-0.5 inline text-[var(--amber)]" aria-hidden />}
                {VARIANT_LABEL[result.variant]}版
              </span>
            </p>
            <p className="mt-2 max-w-xs text-[var(--dim)]">
              {result.outcome === "new" && "新宠物！已经加入你的队伍，图鉴也点亮了这一格。"}
              {result.outcome === "variant_up" &&
                "抽到了更高形态！这只宠物直接升级，技能也跟着变强了。"}
              {result.outcome === "duplicate" &&
                `孵出了同类新个体！和已有的比一比再决定留哪只——放生任意一只可换进化碎片（这只值 ${result.shardsGained} 块）。`}
            </p>
            {result.pet && (
              <div className="mt-3 w-full max-w-xs rounded-2xl bg-[var(--panel)] p-3 text-left">
                <p className="text-sm">
                  性格「<b>{PERSONALITY_BY_ID[result.pet.personality]?.label}</b>」· 最爱吃
                  <b>{SNACK_BY_ID[result.pet.favSnack]?.name}</b>
                </p>
                <div className="mt-1.5">
                  <PetStats pet={result.pet} compact />
                </div>
                <div className="mt-1.5">
                  <DietLine speciesId={result.pet.speciesId} />
                </div>
              </div>
            )}
            {result.pet && (
              <div className="mt-3 w-full max-w-xs text-left">
                <SpeechBubble
                  line={pickLine("greeting", 0)}
                  vocab={fluentWords(result.pet)}
                  speciesId={result.pet.speciesId}
                  variant={result.pet.variant}
                  mode={result.pet.wornStage}
                  suppressed={isSuppressed(result.pet.wornStage, result.pet.words.length)}
                  caption={
                    result.pet.words.length === 0
                      ? "它还不会说英语。陪它战斗、打对句子，它就会一个词一个词学会。"
                      : `它已经会 ${result.pet.words.length} 个词了，都是你教的。`
                  }
                />
              </div>
            )}
            {result.outcome === "duplicate" &&
            result.pet &&
            state.pets.some(
              (pet) => pet.speciesId === result.pet!.speciesId && pet.id !== result.pet!.id,
            ) ? (
              <div className="mt-3 w-full text-left">
                <PetCompare
                  left={result.pet}
                  candidates={state.pets.filter(
                    (pet) => pet.speciesId === result.pet!.speciesId && pet.id !== result.pet!.id,
                  )}
                  leftLabel="新孵化的"
                  rightLabel="已有的"
                  onDone={() => {
                    setAnim("idle");
                    setResult(null);
                  }}
                  doneLabel={player.eggs > 0 ? "继续孵化" : "收下决定"}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAnim("idle");
                  setResult(null);
                }}
                className="mt-3 rounded-xl bg-[var(--panel)] px-5 py-2.5 font-bold"
              >
                {player.eggs > 0 ? "继续孵化" : "收下它"}
              </button>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-[var(--coral)]">
            {error}
          </p>
        )}
      </section>

      <section aria-label="保底进度" className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display text-lg font-bold">保底计数器</h3>
        <PityBar label="史诗及以上物种" current={player.pitySpecies} total={PITY.species} />
        <PityBar label="异色及以上形态" current={player.pityAlt} total={PITY.alt} />
        <PityBar label="闪光形态" current={player.pityShiny} total={PITY.shiny} />
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          概率公示 — 物种：普通 55% · 稀有 30% · 史诗 11% · 传说 4%（{PITY.species} 抽内必出史诗以上）；
          形态：普通 84% · 异色 13% · 闪光 3%（{PITY.alt} 抽内必出异色以上，{PITY.shiny} 抽内必出闪光）。
          就算只抽到普通版，重复抽到的会孵成新个体，和已有的对比后放生任意一只换碎片，碎片能把它一路升到闪光。野外打败宠物也能收服，
          异色闪光在野外同样可能出现。
        </p>
      </section>

      <section aria-label="补给商店" className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display flex items-center gap-2 text-lg font-bold">
          <Store size={19} className="text-[var(--accent)]" aria-hidden /> 补给商店
        </h3>
        <p className="mt-0.5 text-sm text-[var(--dim)]">
          你有 {player.stardust} 星尘。咿呀球用来收服打败的野生宠物；零食喂给宠物涨经验和好感，
          也能当收服诱饵——投它爱吃的那款，收服率大涨。
        </p>
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--panel)] p-3">
          <BallIcon size={46} />
          <div className="min-w-0 flex-1">
            <p className="font-bold">咿呀球 ×{player.balls}</p>
            <p className="text-sm text-[var(--dim)]">打败野生宠物后扔出去，收服它成为伙伴</p>
          </div>
          <button
            type="button"
            onClick={() => buyBall.mutate()}
            disabled={buyBall.isPending || player.stardust < BALL_PRICE}
            className="shrink-0 rounded-xl bg-[var(--amber)] px-3 py-2 font-bold text-[#3a2703] disabled:opacity-40"
          >
            {BALL_PRICE} 星尘买 1 颗
          </button>
        </div>
        <div className="mt-2 grid gap-2">
          {SNACKS.map((snack) => {
            const owned = state.snacks.find((sn) => sn.snackId === snack.id)?.count ?? 0;
            return (
              <div key={snack.id} className="flex items-center gap-3 rounded-2xl bg-[var(--panel)] p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {snack.name}
                    {owned > 0 && <span className="ml-1.5 text-sm text-[var(--accent)]">×{owned}</span>}
                  </p>
                  <p className="text-sm text-[var(--dim)]">{snack.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => buySnack.mutate(snack.id)}
                  disabled={buySnack.isPending || player.stardust < snack.price}
                  aria-label={`买${snack.name}，${snack.price} 星尘`}
                  className="shrink-0 rounded-xl bg-[var(--accent)] px-3 py-2 font-bold text-[var(--on-accent)] disabled:opacity-40"
                >
                  {snack.price} 星尘
                </button>
              </div>
            );
          })}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold text-[var(--coral)]">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}

function PityBar({ label, current, total }: { label: string; current: number; total: number }) {
  const left = total - current;
  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-[var(--dim)]">
          再抽 <b className="font-display text-base text-[var(--amber)]">{left}</b> 次必出
        </span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full rounded-full bg-[var(--amber)] transition-all duration-500"
          style={{ width: `${Math.min(100, (current / total) * 100)}%` }}
        />
      </div>
    </div>
  );
}
