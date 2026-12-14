import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpCircle,
  AudioLines,
  Baby,
  Cookie,
  Crown,
  Drumstick,
  Lock,
  Medal,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Scale,
  Send,
  Sparkles,
  Sprout,
  Type,
  Wind,
} from "lucide-react";
import { api, type ApiResponse } from "../api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";
import {
EVOLVE_COST,
EXP_PER_LEVEL,
MAX_LEVEL,
PERSONALITY_BY_ID,
RARITY_COLOR,
RARITY_LABEL,
SNACK_BY_ID,
SPECIES,
SPECIES_BY_ID,
SPECIES_META,
fluentWords,
petAttack,
petName,
snackReaction,
type OwnedPet,
} from "../data/game";
import { DietLine, PetStats } from "./PetStats";
import { PetCompare } from "./PetCompare";
import { PetImage, VariantBadge } from "./PetImage";
import { PleadingFace, SpeechBubble } from "./SpeechBubble";
import { SPEECH_LINES, SPEECH_STAGES, isSuppressed, speechStage, unknownWordsIn } from "../data/speech";

const ACHIEVEMENT_ICONS = [Baby, Type, Sprout, MessagesSquare, AudioLines, Crown];

type GameState = ApiResponse<typeof api, "getState">;
const FIELDS = actionFields<typeof Actions>();

const RARITY_ORDER = { legendary: 0, epic: 1, rare: 2, common: 3 } as const;

export function Pets({ state }: { state: GameState }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [error, setError] = useState("");
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  const feed = useMutation({
    mutationFn: (petId: number) => api.feedPet({ petId }),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });
  const evolve = useMutation({
    mutationFn: (petId: number) => api.evolveVariant({ petId }),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });
  const setLeadMut = useMutation({
    mutationFn: (petId: number) => api.setLead({ petId }),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });
  const [snackMsg, setSnackMsg] = useState("");
  const feedSnackMut = useMutation({
    mutationFn: (args: { petId: number; snackId: string }) => api.feedSnack(args),
    onError: (e) => setSnackMsg(e.message),
    onSuccess: (data, args) => {
      const snackName = SNACK_BY_ID[args.snackId]?.name ?? "零食";
      setSnackMsg(
        data.reaction === "fav"
          ? `这是它最爱的${snackName}！眼睛都亮了，经验 +${data.expGained}，好感大涨！`
          : data.reaction === "like"
            ? `它很喜欢${snackName}，吃得津津有味，经验 +${data.expGained}。`
            : data.reaction === "dislike"
              ? `它闻了闻${snackName}，嫌弃地扭开头——这款它讨厌，没吃。`
              : `它把${snackName}吃掉了，经验 +${data.expGained}。`,
      );
    },
    onSettled: invalidate,
  });
  const [devourMsg, setDevourMsg] = useState("");
  const [confirmPreyId, setConfirmPreyId] = useState<number | null>(null);
  const devour = useMutation({
    mutationFn: (args: { predatorId: number; preyPetId: number }) => api.devourPet(args),
    onError: (e) => setDevourMsg(e.message),
    onSuccess: (data) => {
      setConfirmPreyId(null);
      setDevourMsg(
        data.favoritePrey
          ? `啊呜一口！这是它最爱的猎物，吃得心满意足，经验 +${data.expGained}！`
          : `啊呜一口吞下去了，舔舔嘴，经验 +${data.expGained}。`,
      );
    },
    onSettled: invalidate,
  });
  const [confirmRelease, setConfirmRelease] = useState(false);
  const release = useMutation({
    mutationFn: (petId: number) => api.releasePet({ petId }),
    onError: (e) => setError(e.message),
    onSuccess: (data) => {
      setConfirmRelease(false);
      setSelectedId(null);
      setError("");
      setSnackMsg(`已放生，换回 ${data.shardsGained} 块${SPECIES_BY_ID[data.speciesId]?.name ?? ""}碎片。`);
    },
    onSettled: invalidate,
  });
  const [nickText, setNickText] = useState<string | null>(null);
  const nicknameMut = useMutation({
    mutationFn: (args: { petId: number; nickname: string }) => api.setNickname(args),
    onError: (e) => setError(e.message),
    onSuccess: () => {
      setNickText(null);
      setError("");
    },
    onSettled: invalidate,
  });
  const wear = useMutation({
    mutationFn: (args: { petId: number; stage: number | null }) => api.setWornAchievement(args),
    onError: (e) => setError(e.message),
    onSuccess: () => setError(""),
    onSettled: invalidate,
  });

  // --- language growth ---
  const [lineSeed, setLineSeed] = useState(0);
  const [taught, setTaught] = useState<{
    petId: number;
    line: string;
    newWords: string[];
    revivedWords: string[];
  } | null>(null);
  const [teachText, setTeachText] = useState("");
  const [teachError, setTeachError] = useState("");
  const teach = useMutation({
    mutationFn: (args: { petId: number; text: string }) => api.teachPet(args),
    onError: (e) => setTeachError(e.message),
    onSuccess: (data, args) => {
      setTeachError("");
      setTaught({
        petId: args.petId,
        line: args.text,
        newWords: data.newWords,
        revivedWords: data.revivedWords,
      });
      setTeachText("");
    },
    onSettled: invalidate,
  });

  const owned = [...state.pets].sort((a, b) => {
    const ra = RARITY_ORDER[SPECIES_BY_ID[a.speciesId]?.rarity ?? "common"];
    const rb = RARITY_ORDER[SPECIES_BY_ID[b.speciesId]?.rarity ?? "common"];
    return ra - rb || a.id - b.id;
  });
  const selected: OwnedPet | null =
    owned.find((p) => p.id === selectedId) ?? owned.find((p) => p.isLead) ?? owned[0] ?? null;
  const shardOf = (speciesId: string) =>
    state.shards.find((s) => s.speciesId === speciesId)?.shards ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[var(--dim)]">
        你有 {owned.length} 只宠物（{new Set(owned.map((p) => p.speciesId)).size} / {SPECIES.length} 种）。
        每只的性格、属性和最爱零食都不一样——打败野生宠物扔咿呀球，就能收服新个体。
      </p>
      <div className="grid grid-cols-3 gap-2" role="list" aria-label="我的宠物">
        {owned.map((pet) => {
          const sp = SPECIES_BY_ID[pet.speciesId];
          if (!sp) return null;
          const isSel = selected?.id === pet.id;
          return (
            <button
              key={pet.id}
              type="button"
              role="listitem"
              onClick={() => {
                setSelectedId(pet.id);
                setCompareOpen(false);
                setConfirmRelease(false);
              }}
              aria-pressed={isSel}
              className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 bg-[var(--surface)] p-2 ${
                isSel ? "border-[var(--accent)]" : "border-transparent"
              }`}
            >
              {pet.isLead && (
                <span className="absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded-full bg-[var(--amber)] px-1.5 py-0.5 text-[10px] font-bold text-[#3a2703]">
                  <Crown size={10} aria-hidden /> 出战
                </span>
              )}
              <PetImage speciesId={pet.speciesId} variant={pet.variant} size={76} />
              <span className="max-w-full truncate text-sm font-bold">{petName(pet)}</span>
              <span className="text-[11px] text-[var(--dim)]">
                {pet.nickname ? `${sp.name} · ` : ""}
                {PERSONALITY_BY_ID[pet.personality]?.label}性格
              </span>
              <span className="flex items-center gap-1">
                <VariantBadge variant={pet.variant} />
                <span className="text-xs text-[var(--dim)]">Lv.{pet.level}</span>
              </span>
              {pet.wornStage !== null && (
                <span
                  className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                    isSuppressed(pet.wornStage, pet.words.length)
                      ? "bg-[var(--coral)]/15 text-[var(--coral)]"
                      : "bg-[var(--amber)]/20 text-[var(--amber)]"
                  }`}
                >
                  <Medal size={10} aria-hidden />
                  {SPEECH_STAGES[pet.wornStage]?.label}
                  {isSuppressed(pet.wornStage, pet.words.length) && "·封印中"}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selected && (() => {
        const sp = SPECIES_BY_ID[selected.speciesId];
        if (!sp) return null;
        const shards = shardOf(selected.speciesId);
        const evolveCost = selected.variant < 2 ? EVOLVE_COST[selected.variant] : null;
        const expInLevel = selected.exp % EXP_PER_LEVEL;
        const suppressed = isSuppressed(selected.wornStage, selected.words.length);
        return (
          <section aria-label={`${sp.name}详情`} className="anim-pop rounded-2xl bg-[var(--surface)] p-4">
            <div className="flex gap-3">
              <div className={`relative shrink-0 ${suppressed ? "[&_img]:saturate-[0.5]" : ""}`}>
                <PetImage
                  speciesId={selected.speciesId}
                  variant={selected.variant}
                  size={118}
                  bob={!suppressed}
                />
                {suppressed && (
                  <span className="anim-plead absolute -right-2 -bottom-2">
                    <PleadingFace size={56} />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-2xl font-bold">{petName(selected)}</h3>
                  {selected.nickname && (
                    <span className="text-sm text-[var(--dim)]">（{sp.name}）</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setNickText(selected.nickname ?? "")}
                    className="flex items-center gap-0.5 rounded-full bg-[var(--panel)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                    aria-label={`给${sp.name}改名`}
                  >
                    <Pencil size={11} aria-hidden /> 改名
                  </button>
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-bold"
                    style={{ background: `${RARITY_COLOR[sp.rarity]}33`, color: RARITY_COLOR[sp.rarity] }}
                  >
                    {RARITY_LABEL[sp.rarity]} · {sp.element}系
                  </span>
                  <VariantBadge variant={selected.variant} />
                </div>
                {nickText !== null && (
                  <form
                    className="mt-1.5 flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      nicknameMut.mutate({ petId: selected.id, nickname: nickText.trim() });
                    }}
                  >
                    <label className="sr-only" htmlFor="nickname-input">宠物昵称</label>
                    <input
                      {...FIELDS.setNickname.nickname}
                      id="nickname-input"
                      value={nickText}
                      onChange={(e) => setNickText(e.target.value)}
                      placeholder="给它起个名字（留空恢复物种名）"
                      autoComplete="off"
                      className="min-w-0 flex-1 rounded-lg border-2 border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={nicknameMut.isPending}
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
                )}
                <p className="mt-1 text-sm text-[var(--dim)]">{sp.blurb}</p>
                <p className="mt-1 text-sm">
                  等级 <b>Lv.{selected.level}</b> · 攻击 <b>{petAttack(selected)}</b>
                  {selected.variant >= 2 && <span className="text-[var(--amber)]">（闪光 +20%）</span>}
                </p>
                {selected.level < MAX_LEVEL ? (
                  <div className="mt-1.5" aria-label={`经验 ${expInLevel}/${EXP_PER_LEVEL}`}>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
                      <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(expInLevel / EXP_PER_LEVEL) * 100}%` }} />
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--dim)]">再喂 {Math.ceil((EXP_PER_LEVEL - expInLevel) / 12)} 次升到 Lv.{selected.level + 1}</p>
                  </div>
                ) : (
                  <p className="mt-1 text-xs font-bold text-[var(--amber)]">已满级</p>
                )}
              </div>
            </div>

            <div className="mt-3 rounded-xl bg-[var(--panel)] p-3">
              <p className="font-bold">
                提示技能「{sp.skill.name}」
              </p>
              <ul className="mt-1 flex flex-col gap-1 text-sm">
                {sp.skill.tiers.map((t, v) => (
                  <li key={v} className={v === selected.variant ? "font-bold text-[var(--accent)]" : "text-[var(--dim)]"}>
                    {v === 2 ? <Sparkles size={13} className="mr-1 inline" aria-hidden /> : null}
                    {["普通", "异色", "闪光"][v]}版：{t.note}
                    {v === selected.variant && " ← 当前"}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-3 rounded-xl bg-[var(--panel)] p-3">
              <p className="font-bold">个体属性</p>
              <div className="mt-1.5">
                <PetStats pet={selected} />
              </div>
              <div className="mt-2">
                <DietLine speciesId={selected.speciesId} />
              </div>

              <p className="mt-3 font-bold">喂零食</p>
              {state.snacks.length === 0 ? (
                <p className="mt-1 text-sm text-[var(--dim)]">
                  背包里没有零食。去补给站买，或者打赢战斗掉落——喂它最爱的那款，经验和好感都翻倍。
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="选择要喂的零食">
                  {state.snacks.map((sn) => {
                    const snack = SNACK_BY_ID[sn.snackId];
                    if (!snack) return null;
                    const reaction = snackReaction(selected.speciesId, sn.snackId, selected.favSnack);
                    return (
                      <button
                        key={sn.snackId}
                        type="button"
                        disabled={feedSnackMut.isPending}
                        onClick={() => feedSnackMut.mutate({ petId: selected.id, snackId: sn.snackId })}
                        aria-label={`喂${petName(selected)}吃${snack.name}${
                          reaction === "fav" ? "，这是它最爱的" : reaction === "like" ? "，它喜欢这个" : reaction === "dislike" ? "，它讨厌这个" : ""
                        }`}
                        className={`rounded-full px-2.5 py-1 text-sm font-semibold disabled:opacity-40 ${
                          reaction === "fav"
                            ? "bg-[var(--amber)]/25 text-[var(--amber)] ring-1 ring-[var(--amber)]"
                            : reaction === "like"
                              ? "bg-[var(--mint)]/15 text-[var(--mint)]"
                              : reaction === "dislike"
                                ? "bg-[var(--surface)] text-[var(--dim)] line-through"
                                : "bg-[var(--surface)]"
                        }`}
                      >
                        {reaction === "fav" ? "★ " : ""}
                        {snack.name} ×{sn.count}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-1 text-xs text-[var(--dim)]">
                ★ 是它最爱的那款（经验 ×3、好感 +8）；绿色是物种喜欢的（×2）；划掉的是它讨厌的，喂了也不吃。
              </p>
              {snackMsg && (
                <p className="anim-pop mt-1.5 text-sm font-semibold" role="status">
                  {snackMsg}
                </p>
              )}

              {SPECIES_META[selected.speciesId]?.carnivore && (
                <div className="mt-3 rounded-xl bg-[var(--coral)]/8 p-2.5">
                  <p className="flex items-center gap-1 font-bold text-[var(--coral)]">
                    <Drumstick size={16} aria-hidden /> 食肉本性
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--dim)]">
                    它是食肉宠物，最爱吃
                    <b className="text-[var(--coral)]">
                      {SPECIES_BY_ID[SPECIES_META[selected.speciesId]?.prey ?? ""]?.name}
                    </b>
                    。把一只多余的宠物喂给它，能涨一大截经验（最爱猎物双倍）——被吃掉的就回不来了，想清楚。
                  </p>
                  {owned.filter((p) => p.id !== selected.id && !p.isLead).length === 0 ? (
                    <p className="mt-1 text-sm text-[var(--dim)]">现在没有可以喂给它的多余宠物。</p>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="选择喂给它的宠物">
                      {owned
                        .filter((p) => p.id !== selected.id && !p.isLead)
                        .map((prey) => {
                          const isFavPrey =
                            SPECIES_META[selected.speciesId]?.prey === prey.speciesId;
                          const confirming = confirmPreyId === prey.id;
                          return (
                            <button
                              key={prey.id}
                              type="button"
                              disabled={devour.isPending}
                              onClick={() => {
                                if (confirming) {
                                  devour.mutate({ predatorId: selected.id, preyPetId: prey.id });
                                } else {
                                  setConfirmPreyId(prey.id);
                                }
                              }}
                              className={`rounded-full px-2.5 py-1 text-sm font-semibold disabled:opacity-40 ${
                                confirming
                                  ? "bg-[var(--coral)] text-white"
                                  : "bg-[var(--surface)]"
                              }`}
                            >
                              {confirming
                                ? `真的让它吃掉${petName(prey)}？再点一次确认`
                                : `${isFavPrey ? "★ " : ""}喂它吃${petName(prey)}（Lv.${prey.level}）`}
                            </button>
                          );
                        })}
                    </div>
                  )}
                  {devourMsg && (
                    <p className="anim-pop mt-1.5 text-sm font-semibold" role="status">
                      {devourMsg}
                    </p>
                  )}
                </div>
              )}

              {!selected.isLead && owned.length > 1 && (
                <div className="mt-3">
                  {confirmRelease ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">
                        把{petName(selected)}放回野外？会换回进化碎片，它学会的英语也会一起离开。
                      </span>
                      <button
                        type="button"
                        disabled={release.isPending}
                        onClick={() => release.mutate(selected.id)}
                        className="rounded-xl bg-[var(--coral)] px-3 py-1.5 text-sm font-bold text-white disabled:opacity-40"
                      >
                        确认放生
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRelease(false)}
                        className="rounded-xl bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold"
                      >
                        算了
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRelease(true)}
                      className="flex items-center gap-1 rounded-xl bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold text-[var(--dim)]"
                    >
                      <Wind size={14} aria-hidden /> 放生换碎片
                    </button>
                  )}
                </div>
              )}
            </div>

            {owned.some((pet) => pet.speciesId === selected.speciesId && pet.id !== selected.id) && (
              <div className="mt-3">
                <button
                  type="button"
                  aria-expanded={compareOpen}
                  onClick={() => setCompareOpen((v) => !v)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--panel)] py-2.5 font-bold text-[var(--accent)]"
                >
                  <Scale size={17} aria-hidden />
                  {compareOpen
                    ? "收起同类对比"
                    : `和同类对比（还有 ${owned.filter((pet) => pet.speciesId === selected.speciesId && pet.id !== selected.id).length} 只${sp.name}）`}
                </button>
                {compareOpen && (
                  <div className="mt-2">
                    <PetCompare
                      left={selected}
                      candidates={owned.filter(
                        (pet) => pet.speciesId === selected.speciesId && pet.id !== selected.id,
                      )}
                      leftLabel="当前这只"
                      rightLabel="同类伙伴"
                      onDone={() => setCompareOpen(false)}
                      doneLabel="关闭对比"
                    />
                  </div>
                )}
              </div>
            )}

            {(() => {
              const vocab = fluentWords(selected);
              const { stage, index: realIndex, next } = speechStage(selected.words.length);
              const worn = selected.wornStage;
              const pool = [...SPEECH_LINES.idle, ...selected.phrases];
              const line =
                taught?.petId === selected.id
                  ? taught.line
                  : (pool[Math.abs(lineSeed) % pool.length] ?? SPEECH_LINES.idle[0] ?? "");
              const stuck = unknownWordsIn(line, vocab);
              const progress = next
                ? Math.min(100, ((selected.words.length - stage.min) / (next.min - stage.min)) * 100)
                : 100;
              return (
                <div className="mt-3 rounded-xl bg-[var(--panel)] p-3">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p className="font-bold">语言成长</p>
                    <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
                      真实水平 · {stage.label}
                    </span>
                    {worn !== null && (
                      <span
                        className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${
                          suppressed
                            ? "bg-[var(--coral)]/15 text-[var(--coral)]"
                            : "bg-[var(--amber)]/20 text-[var(--amber)]"
                        }`}
                      >
                        <Medal size={12} aria-hidden /> 佩戴「{SPEECH_STAGES[worn]?.label}」
                      </span>
                    )}
                    <span className="text-xs text-[var(--dim)]">
                      会 {selected.words.length} 个词 · {selected.phrases.length} 句整话
                      {selected.staleWords.length > 0 && (
                        <span className="font-semibold text-[var(--amber)]">
                          {" "}· {selected.staleWords.length} 个生疏了
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    {stage.desc}。它只会说陪你战斗时你打对过的英语——没见过的词，它只能结巴。
                    学过的词 3 天没在战斗或教学中复现就会生疏，说到时重新结巴，复习一次就恢复。
                    {next && `再学会 ${next.min - selected.words.length} 个词就到「${next.label}」。`}
                  </p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                    <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${progress}%` }} />
                  </div>

                  <p className="mt-3 flex items-center gap-1 font-bold">
                    <Medal size={16} className="text-[var(--amber)]" aria-hidden /> 语言成就
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    学会的词够多就解锁成就。佩戴哪个，它就只能按哪个成就的模式说话——就算已经对答如流，戴上「咿咿学语」也只能咿咿呀呀。
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="语言成就">
                    {SPEECH_STAGES.map((s, i) => {
                      const Icon = ACHIEVEMENT_ICONS[i] ?? Medal;
                      const unlocked = selected.words.length >= s.min;
                      const isWorn = worn === i;
                      return (
                        <button
                          key={s.label}
                          type="button"
                          disabled={!unlocked || wear.isPending}
                          onClick={() => wear.mutate({ petId: selected.id, stage: isWorn ? null : i })}
                          aria-pressed={isWorn}
                          aria-label={
                            !unlocked
                              ? `成就${s.label}，学会 ${s.min} 个词解锁，还差 ${s.min - selected.words.length} 个`
                              : isWorn
                                ? `摘下成就${s.label}`
                                : `佩戴成就${s.label}，${s.modeDesc}`
                          }
                          className={`flex flex-col items-center gap-0.5 rounded-xl border-2 px-1 py-2 text-center ${
                            isWorn
                              ? "border-[var(--amber)] bg-[var(--amber)]/15"
                              : unlocked
                                ? "border-transparent bg-[var(--surface)]"
                                : "border-transparent bg-[var(--surface)] opacity-45"
                          }`}
                        >
                          {unlocked ? (
                            <Icon size={20} className={isWorn ? "text-[var(--amber)]" : "text-[var(--accent)]"} aria-hidden />
                          ) : (
                            <Lock size={20} className="text-[var(--dim)]" aria-hidden />
                          )}
                          <span className="text-sm font-bold">{s.label}</span>
                          <span className="text-[11px] leading-tight text-[var(--dim)]">
                            {!unlocked
                              ? `学会 ${s.min} 词解锁`
                              : isWorn
                                ? i < realIndex
                                  ? "佩戴中 · 封印它的嘴"
                                  : "佩戴中 · 点一下摘下"
                                : s.min === 0
                                  ? "已解锁 · 点一下佩戴"
                                  : `已解锁（${s.min} 词）`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {worn !== null && (
                    <p className="mt-1.5 text-xs text-[var(--dim)]">{SPEECH_STAGES[worn]?.modeDesc}。</p>
                  )}
                  {suppressed ? (
                    <div className="anim-pop mt-2 flex items-center gap-2.5 rounded-xl bg-[var(--coral)]/12 p-2.5" role="status">
                      <span className="anim-plead shrink-0">
                        <PleadingFace size={44} />
                      </span>
                      <p className="min-w-0 flex-1 text-sm">
                        它明明已经「{stage.label}」了，却被「{SPEECH_STAGES[worn ?? 0]?.label}」封住了嘴，
                        幽怨难受地看着你，眼泪都快掉下来了……
                      </p>
                      <button
                        type="button"
                        disabled={wear.isPending}
                        onClick={() => wear.mutate({ petId: selected.id, stage: null })}
                        className="shrink-0 rounded-xl bg-[var(--coral)] px-3 py-2 font-bold text-white disabled:opacity-40"
                      >
                        放它说话
                      </button>
                    </div>
                  ) : (
                    worn !== null && (
                      <button
                        type="button"
                        disabled={wear.isPending}
                        onClick={() => wear.mutate({ petId: selected.id, stage: null })}
                        className="mt-2 rounded-xl bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold text-[var(--accent)] disabled:opacity-40"
                      >
                        摘下成就，按真实水平说话
                      </button>
                    )
                  )}

                  <div className="mt-2.5">
                    <SpeechBubble
                      line={line}
                      vocab={vocab}
                      speciesId={selected.speciesId}
                      variant={selected.variant}
                      avatarSize={48}
                      mode={worn}
                      suppressed={suppressed}
                      caption={
                        taught?.petId === selected.id
                          ? [
                              taught.newWords.length > 0
                                ? `它学会了新词：${taught.newWords.join("、")}`
                                : "",
                              taught.revivedWords.length > 0
                                ? `生疏词恢复流利：${taught.revivedWords.join("、")}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join("；") || "这些词它已经会了，而且还很熟"
                          : undefined
                      }
                    />
                  </div>
                  {!suppressed && stuck.length > 0 && (
                    <p className="mt-2 text-xs text-[var(--dim)]">
                      它卡在{" "}
                      {stuck.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setTeachText(w)}
                          className="mx-0.5 rounded-full bg-[var(--surface)] px-2 py-0.5 font-semibold text-[var(--accent)]"
                          aria-label={`教它单词 ${w}`}
                        >
                          {w}
                        </button>
                      ))}{" "}
                      ——点一下填进下面，教它说。
                    </p>
                  )}
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTaught(null);
                        setLineSeed((s) => s + 1);
                      }}
                      className="flex items-center gap-1 rounded-xl bg-[var(--surface)] px-3 py-2 font-semibold text-[var(--accent)]"
                    >
                      <MessageCircle size={15} aria-hidden /> 逗它说话
                    </button>
                    <form
                      className="flex min-w-0 flex-1 gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!teachText.trim()) {
                          setTeachError("先打一句英文再教它，比如：You can do it!");
                          return;
                        }
                        teach.mutate({ petId: selected.id, text: teachText.trim() });
                      }}
                    >
                      <label className="sr-only" htmlFor="teach-input">打一句英文教它</label>
                      <input
                        {...FIELDS.teachPet.text}
                        id="teach-input"
                        value={teachText}
                        onChange={(e) => setTeachText(e.target.value)}
                        placeholder="Type English to teach it…"
                        autoComplete="off"
                        autoCapitalize="none"
                        className="min-w-0 flex-1 rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                      />
                      <button
                        type="submit"
                        disabled={teach.isPending}
                        className="flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-2 font-bold text-[var(--on-accent)] disabled:opacity-40"
                      >
                        <Send size={15} aria-hidden /> 教它
                      </button>
                    </form>
                  </div>
                  {teachError && (
                    <p role="alert" className="mt-1.5 text-sm font-semibold text-[var(--coral)]">
                      {teachError}
                    </p>
                  )}
                  {selected.words.length > 0 && (
                    <div className="mt-2.5">
                      <p className="text-xs font-semibold text-[var(--dim)]">
                        它的词汇本
                        {selected.staleWords.length > 0 &&
                          `（${selected.staleWords.length} 个生疏词标成黄色，点一下填进输入框复习它）`}
                      </p>
                      <div className="mt-1 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                        {selected.words.map((w) => {
                          const stale = selected.staleWords.includes(w);
                          return stale ? (
                            <button
                              key={w}
                              type="button"
                              onClick={() => setTeachText(w)}
                              aria-label={`复习生疏词 ${w}`}
                              className="rounded-full border border-dashed border-[var(--amber)] bg-[var(--amber)]/15 px-2 py-0.5 text-xs font-semibold text-[var(--amber)]"
                            >
                              {w} · 生疏
                            </button>
                          ) : (
                            <span
                              key={w}
                              className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-xs font-medium"
                            >
                              {w}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {error && (
              <p role="alert" className="mt-2 text-sm font-semibold text-[var(--coral)]">
                {error}
              </p>
            )}

            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => feed.mutate(selected.id)}
                disabled={feed.isPending || state.player.feed < 1 || selected.level >= MAX_LEVEL}
                className="flex items-center justify-center gap-1 rounded-xl bg-[var(--mint)] px-2 py-2.5 font-bold text-[#06301f] disabled:opacity-40"
              >
                <Cookie size={16} aria-hidden /> 喂食（{state.player.feed}）
              </button>
              <button
                type="button"
                onClick={() => evolve.mutate(selected.id)}
                disabled={evolve.isPending || evolveCost === null || shards < (evolveCost ?? 0)}
                className="flex items-center justify-center gap-1 rounded-xl bg-[var(--accent)] px-2 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-40"
              >
                <ArrowUpCircle size={16} aria-hidden />
                {evolveCost === null ? "已闪光" : `进化 ${evolveCost} 碎片`}
              </button>
              <button
                type="button"
                onClick={() => setLeadMut.mutate(selected.id)}
                disabled={setLeadMut.isPending || selected.isLead}
                className="flex items-center justify-center gap-1 rounded-xl bg-[var(--amber)] px-2 py-2.5 font-bold text-[#3a2703] disabled:opacity-40"
              >
                <Crown size={16} aria-hidden /> {selected.isLead ? "出战中" : "设为出战"}
              </button>
            </div>
            <p className="mt-2 text-xs text-[var(--dim)]">
              {sp.name}碎片：{shards} 块（放生同类宠物时获得；普通→异色 15 块，异色→闪光 40 块）
            </p>
          </section>
        );
      })()}
    </div>
  );
}
