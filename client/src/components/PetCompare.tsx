import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Crown, Heart, Scale, Sparkles, Wind } from "lucide-react";
import { api } from "../api";
import {
  PERSONALITY_BY_ID,
  SNACK_BY_ID,
  SPECIES_BY_ID,
  SPECIES_META,
  STAT_KEYS,
  STAT_LABEL,
  VARIANT_LABEL,
  effectiveStats,
  petName,
  releaseShardValue,
  skillTier,
  statQuality,
  type OwnedPet,
} from "../data/game";
import { speechStage } from "../data/speech";
import { PetImage, VariantBadge } from "./PetImage";

export interface CompareOutcome {
  kind: "both" | "kept_left" | "kept_right";
  shardsGained: number;
  keptPetId: number | null;
  releasedPetId: number | null;
}

// Side-by-side comparison of two same-species individuals: every
// differing attribute, the five-stat gaps with species-range bars, and
// the keep/release decision. Releasing either pays evolution shards;
// releasing the lead hands the lead role to the kept pet.
export function PetCompare({
  left,
  candidates,
  leftLabel = "新来的",
  rightLabel = "已有的",
  onResolved,
  onDone,
  doneLabel = "继续",
}: {
  left: OwnedPet;
  candidates: OwnedPet[];
  leftLabel?: string;
  rightLabel?: string;
  onResolved?: (outcome: CompareOutcome) => void;
  onDone?: () => void;
  doneLabel?: string;
}) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(candidates[0]?.id ?? null);
  const [confirm, setConfirm] = useState<"left" | "right" | null>(null);
  const [resolved, setResolved] = useState<{ outcome: CompareOutcome; message: string } | null>(
    null,
  );
  const [error, setError] = useState("");

  const resolve = useMutation({
    mutationFn: (args: { keepPetId: number; releasePetId: number }) =>
      api.resolveDuplicate(args),
    onError: (e) => setError(e.message),
    onSuccess: (data, args) => {
      const keptLeft = args.keepPetId === left.id;
      const outcome: CompareOutcome = {
        kind: keptLeft ? "kept_left" : "kept_right",
        shardsGained: data.shardsGained,
        keptPetId: args.keepPetId,
        releasedPetId: args.releasePetId,
      };
      const speciesName = SPECIES_BY_ID[data.speciesId]?.name ?? "";
      setResolved({
        outcome,
        message: `已留下${petName(data.keptPet)}，放生的那只换回了 ${data.shardsGained} 块${speciesName}进化碎片。`,
      });
      setConfirm(null);
      onResolved?.(outcome);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });

  const right = candidates.find((c) => c.id === selectedId) ?? candidates[0] ?? null;
  const species = SPECIES_BY_ID[left.speciesId];

  if (resolved) {
    return (
      <section
        aria-label="对比结果"
        className="anim-pop rounded-2xl bg-[var(--surface)] p-4 text-center"
      >
        <p className="flex items-center justify-center gap-1.5 font-bold" role="status">
          <Sparkles size={17} className="text-[var(--amber)]" aria-hidden />
          {resolved.message}
        </p>
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="font-display mt-3 rounded-2xl bg-[var(--accent)] px-8 py-2.5 text-lg font-bold text-[var(--on-accent)]"
          >
            {doneLabel}
          </button>
        )}
      </section>
    );
  }

  if (!right || !species) return null;

  const effL = effectiveStats(left);
  const effR = effectiveStats(right);
  const qualL = statQuality(left);
  const qualR = statQuality(right);
  const winsL = STAT_KEYS.filter((k) => effL[k] > effR[k]).length;
  const winsR = STAT_KEYS.filter((k) => effR[k] > effL[k]).length;
  const meta = SPECIES_META[left.speciesId];

  const diffs: string[] = [];
  if (left.variant !== right.variant)
    diffs.push(
      `形态：${leftLabel}是${VARIANT_LABEL[left.variant]}版，${rightLabel}是${VARIANT_LABEL[right.variant]}版，提示技能「${species.skill.name}」${left.variant > right.variant ? leftLabel : rightLabel}更强`,
    );
  if (left.level !== right.level)
    diffs.push(
      `等级：${leftLabel} Lv.${left.level}，${rightLabel} Lv.${right.level}（差 ${Math.abs(left.level - right.level)} 级）`,
    );
  if (left.personality !== right.personality) {
    const pl = PERSONALITY_BY_ID[left.personality];
    const pr = PERSONALITY_BY_ID[right.personality];
    diffs.push(
      `性格：${leftLabel}「${pl?.label}」（${pl ? `${STAT_LABEL[pl.up]} +10% · ${STAT_LABEL[pl.down]} −10%` : ""}），${rightLabel}「${pr?.label}」（${pr ? `${STAT_LABEL[pr.up]} +10% · ${STAT_LABEL[pr.down]} −10%` : ""}）`,
    );
  }
  if (left.favSnack !== right.favSnack)
    diffs.push(
      `最爱零食：${leftLabel}爱吃${SNACK_BY_ID[left.favSnack]?.name}，${rightLabel}爱吃${SNACK_BY_ID[right.favSnack]?.name}`,
    );
  if (left.words.length !== right.words.length)
    diffs.push(
      `词汇量：${leftLabel}会 ${left.words.length} 个词（${speechStage(left.words.length).stage.label}），${rightLabel}会 ${right.words.length} 个词（${speechStage(right.words.length).stage.label}）——放生谁，谁的英语就一起离开`,
    );
  if (left.staleWords.length !== right.staleWords.length)
    diffs.push(
      `生疏词：${leftLabel}有 ${left.staleWords.length} 个，${rightLabel}有 ${right.staleWords.length} 个（3 天没复现就会生疏，复习可恢复）`,
    );
  if (left.affection !== right.affection)
    diffs.push(`好感：${leftLabel} ${left.affection}，${rightLabel} ${right.affection}`);
  for (const k of STAT_KEYS) {
    if (effL[k] !== effR[k]) {
      const better = effL[k] > effR[k] ? leftLabel : rightLabel;
      diffs.push(
        `${STAT_LABEL[k]}：${leftLabel} ${effL[k]} vs ${rightLabel} ${effR[k]}，${better}高 ${Math.abs(effL[k] - effR[k])}`,
      );
    }
  }

  const keepBoth = () => {
    const outcome: CompareOutcome = {
      kind: "both",
      shardsGained: 0,
      keptPetId: null,
      releasedPetId: null,
    };
    setResolved({
      outcome,
      message: `两只都留下了。${petName(left)}和${petName(right)}以后可以轮流出战，教新宠说话正好复习一遍。`,
    });
    onResolved?.(outcome);
  };

  const releaseTarget = confirm === "left" ? left : confirm === "right" ? right : null;
  const keepTarget = confirm === "left" ? right : confirm === "right" ? left : null;

  return (
    <section aria-label={`${species.name}同类对比`} className="rounded-2xl bg-[var(--surface)] p-4">
      <h3 className="font-display flex items-center gap-2 text-xl font-bold">
        <Scale size={20} className="text-[var(--accent)]" aria-hidden />
        同类对比 · {species.name}
      </h3>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        你已经有同类的{species.name}了。把两只的差异和数据差距看清楚，再决定留哪只——也可以两只都留。
      </p>

      {candidates.length > 1 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="选择要对比的已有宠物">
          {candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={right.id === c.id}
              onClick={() => {
                setSelectedId(c.id);
                setConfirm(null);
              }}
              className={`rounded-full border-2 px-2.5 py-1 text-sm font-semibold ${
                right.id === c.id
                  ? "border-[var(--accent)] bg-[var(--accent)]/12"
                  : "border-transparent bg-[var(--panel)]"
              }`}
            >
              {petName(c)} · Lv.{c.level} · {VARIANT_LABEL[c.variant]}
              {c.isLead ? " · 出战中" : ""}
            </button>
          ))}
        </div>
      )}

      {/* header cards */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          { pet: left, label: leftLabel, qual: qualL },
          { pet: right, label: rightLabel, qual: qualR },
        ].map(({ pet, label, qual }) => (
          <div key={pet.id} className="flex flex-col items-center rounded-2xl bg-[var(--panel)] p-3 text-center">
            <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
              {label}
            </span>
            <div className="mt-1.5">
              <PetImage speciesId={pet.speciesId} variant={pet.variant} size={92} bob />
            </div>
            <p className="font-display mt-1 text-lg leading-tight font-bold">{petName(pet)}</p>
            <p className="mt-0.5 flex flex-wrap items-center justify-center gap-1 text-xs text-[var(--dim)]">
              <VariantBadge variant={pet.variant} />
              <span>Lv.{pet.level}</span>
              {pet.isLead && (
                <span className="flex items-center gap-0.5 rounded-full bg-[var(--amber)] px-1.5 py-0.5 font-bold text-[#3a2703]">
                  <Crown size={10} aria-hidden /> 出战中
                </span>
              )}
            </p>
            <p className="mt-1 text-xs">
              个体评价 <b>{qual.label}</b>（资质 {Math.round(qual.score * 100)}%）
            </p>
            <p className="text-xs text-[var(--dim)]">
              性格「{PERSONALITY_BY_ID[pet.personality]?.label}」· 最爱
              {SNACK_BY_ID[pet.favSnack]?.name}
            </p>
            <p className="flex items-center gap-1 text-xs text-[var(--dim)]">
              <Heart size={11} className="text-[var(--coral)]" aria-hidden /> 好感 {pet.affection}
              · 会 {pet.words.length} 词
              {pet.staleWords.length > 0 && (
                <span className="font-semibold text-[var(--amber)]">
                  （{pet.staleWords.length} 个生疏）
                </span>
              )}
            </p>
          </div>
        ))}
      </div>

      {/* verdict */}
      <p className="mt-3 rounded-xl bg-[var(--accent)]/10 px-3 py-2 text-center text-sm font-semibold" role="status">
        五维实战值：{leftLabel}赢 {winsL} 项 · {rightLabel}赢 {winsR} 项
        {winsL === winsR
          ? "，势均力敌，看性格和词汇量决定"
          : `，${winsL > winsR ? leftLabel : rightLabel}整体更能打`}
        ；资质 {Math.round(qualL.score * 100)}% vs {Math.round(qualR.score * 100)}%
      </p>

      {/* five-stat gaps */}
      <div className="mt-3 grid gap-2.5">
        {STAT_KEYS.map((k) => {
          const range = meta?.stats[k];
          const pct = (v: number) =>
            range
              ? Math.max(4, Math.min(100, ((v - range[0]) / Math.max(1, range[1] - range[0])) * 100))
              : 50;
          const diff = effL[k] - effR[k];
          return (
            <div key={k}>
              <div className="flex items-baseline justify-between text-sm">
                <span className={`font-display font-bold ${diff > 0 ? "text-[var(--mint)]" : ""}`}>
                  {effL[k]}
                  <span className="ml-1 text-xs font-medium text-[var(--dim)]">
                    个体值 {left.stats[k]}
                  </span>
                </span>
                <span className="font-semibold">
                  {STAT_LABEL[k]}
                  {diff !== 0 && (
                    <span className={diff > 0 ? "text-[var(--mint)]" : "text-[var(--coral)]"}>
                      {" "}
                      {diff > 0 ? `${leftLabel} +${diff}` : `${rightLabel} +${-diff}`}
                    </span>
                  )}
                  {diff === 0 && <span className="text-[var(--dim)]"> 持平</span>}
                </span>
                <span className={`font-display text-right font-bold ${diff < 0 ? "text-[var(--mint)]" : ""}`}>
                  <span className="mr-1 text-xs font-medium text-[var(--dim)]">
                    个体值 {right.stats[k]}
                  </span>
                  {effR[k]}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5" aria-hidden>
                <div className="flex h-2 flex-1 justify-end overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct(left.stats[k])}%`,
                      background: diff > 0 ? "var(--mint)" : "var(--accent)",
                    }}
                  />
                </div>
                <span className="w-14 shrink-0 text-center text-[10px] text-[var(--dim)]">
                  {range ? `${range[0]}–${range[1]}` : ""}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct(right.stats[k])}%`,
                      background: diff < 0 ? "var(--mint)" : "var(--accent)",
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-[var(--dim)]">
        大数字是含性格、等级、形态加成的实战值；条长是原始个体值在种族范围里的位置，越满越接近上限。
      </p>

      {/* attribute rows */}
      <div className="mt-3 overflow-hidden rounded-xl bg-[var(--panel)] text-sm">
        {[
          {
            label: "提示技能",
            l: `「${species.skill.name}」${skillTier(left)?.note ?? ""}`,
            r: `「${species.skill.name}」${skillTier(right)?.note ?? ""}`,
          },
          {
            label: "语言水平",
            l: `${speechStage(left.words.length).stage.label} · ${left.words.length} 词 · ${left.phrases.length} 句整话`,
            r: `${speechStage(right.words.length).stage.label} · ${right.words.length} 词 · ${right.phrases.length} 句整话`,
          },
          {
            label: "放生收益",
            l: `${releaseShardValue(left)} 块进化碎片`,
            r: `${releaseShardValue(right)} 块进化碎片`,
          },
        ].map((row, i) => (
          <div
            key={row.label}
            className={`grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 ${
              i > 0 ? "border-t border-[var(--border)]" : ""
            }`}
          >
            <span className={row.l !== row.r ? "font-semibold" : "text-[var(--dim)]"}>{row.l}</span>
            <span className="text-xs font-bold text-[var(--dim)]">{row.label}</span>
            <span className={`text-right ${row.l !== row.r ? "font-semibold" : "text-[var(--dim)]"}`}>
              {row.r}
            </span>
          </div>
        ))}
      </div>

      {/* difference list */}
      <div className="mt-3">
        <p className="font-bold">差异点清单</p>
        {diffs.length === 0 ? (
          <p className="mt-1 text-sm text-[var(--dim)]">
            两只几乎一模一样——留哪只都行，放生一只换碎片也不亏。
          </p>
        ) : (
          <ul className="mt-1 grid gap-1 text-sm">
            {diffs.map((d) => (
              <li key={d} className="flex gap-1.5">
                <span aria-hidden className="text-[var(--accent)]">•</span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-[var(--coral)]">
          {error}
        </p>
      )}

      {/* decision */}
      {confirm && releaseTarget && keepTarget ? (
        <div className="anim-pop mt-3 rounded-xl bg-[var(--coral)]/10 p-3" role="alertdialog" aria-label="确认放生">
          <p className="text-sm font-semibold">
            留下{petName(keepTarget)}，把{petName(releaseTarget)}放回野外？
            它会换回 {releaseShardValue(releaseTarget)} 块进化碎片
            {releaseTarget.words.length > 0 &&
              `，但它学会的 ${releaseTarget.words.length} 个英语词也会一起离开`}
            {releaseTarget.isLead && `；它是出战宠物，放生后${petName(keepTarget)}自动接替出战`}
            。
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={resolve.isPending}
              onClick={() =>
                resolve.mutate({ keepPetId: keepTarget.id, releasePetId: releaseTarget.id })
              }
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--coral)] px-3 py-2.5 font-bold text-white disabled:opacity-40"
            >
              <Wind size={16} aria-hidden /> 确认放生{petName(releaseTarget)}
            </button>
            <button
              type="button"
              onClick={() => setConfirm(null)}
              className="rounded-xl bg-[var(--panel)] px-4 py-2.5 font-semibold"
            >
              再想想
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-2">
          <button
            type="button"
            onClick={keepBoth}
            className="font-display rounded-2xl bg-[var(--accent)] py-3 text-lg font-bold text-[var(--on-accent)]"
          >
            两只都留
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirm("right")}
              className="rounded-xl bg-[var(--panel)] px-2 py-2.5 text-sm font-bold"
            >
              只留{leftLabel}
              <span className="block text-xs font-medium text-[var(--dim)]">
                放生{petName(right)}，+{releaseShardValue(right)} 碎片
              </span>
            </button>
            <button
              type="button"
              onClick={() => setConfirm("left")}
              className="rounded-xl bg-[var(--panel)] px-2 py-2.5 text-sm font-bold"
            >
              只留{rightLabel}
              <span className="block text-xs font-medium text-[var(--dim)]">
                放生{petName(left)}，+{releaseShardValue(left)} 碎片
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
