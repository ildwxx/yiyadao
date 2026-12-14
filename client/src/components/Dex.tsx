import { RARITY_COLOR, RARITY_LABEL, SPECIES, SPECIES_META, STAT_KEYS, STAT_LABEL, VARIANT_LABEL } from "../data/game";
import { DietLine } from "./PetStats";
import { PetImage } from "./PetImage";
import type { ApiResponse } from "../api";
import type { api } from "../api";

type GameState = ApiResponse<typeof api, "getState">;

// 图鉴: every species x its three forms. Unlocked forms show in full color;
// locked forms are silhouettes — the empty slots are the point.
export function Dex({ state }: { state: GameState }) {
  const unlocked = new Set(state.collection.map((c) => `${c.speciesId}:${c.variant}`));
  const total = SPECIES.length * 3;
  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-2xl bg-[var(--surface)] p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl font-bold">收集图鉴</h3>
          <span className="font-display text-xl font-bold text-[var(--accent)]">
            {unlocked.size} / {total}
          </span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${(unlocked.size / total) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          每个物种都有普通、异色、闪光三格。孵蛋、或者在野外打败它扔咿呀球收服，都能点亮；
          每只个体的性格和属性都在种族范围内随机，抓到极品个体比集齐图鉴更难。
        </p>
      </section>

      {SPECIES.map((sp) => (
        <section key={sp.id} aria-label={`${sp.name}图鉴`} className="rounded-2xl bg-[var(--surface)] p-3">
          <div className="mb-2 flex items-center gap-2">
            <h4 className="font-display text-lg font-bold">{sp.name}</h4>
            <span
              className="rounded-full px-2 py-0.5 text-xs font-bold"
              style={{ background: `${RARITY_COLOR[sp.rarity]}33`, color: RARITY_COLOR[sp.rarity] }}
            >
              {RARITY_LABEL[sp.rarity]} · {sp.element}系
            </span>
            <span className="text-xs text-[var(--dim)]">技能：{sp.skill.name}</span>
          </div>
          <DietLine speciesId={sp.id} />
          <p className="mb-2 text-xs text-[var(--dim)]">
            种族属性范围：
            {STAT_KEYS.map((k) => {
              const r = SPECIES_META[sp.id]?.stats[k];
              return `${STAT_LABEL[k]} ${r?.[0]}–${r?.[1]}`;
            }).join(" · ")}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((v) => {
              const has = unlocked.has(`${sp.id}:${v}`);
              return (
                <div
                  key={v}
                  className={`flex flex-col items-center gap-1 rounded-xl p-2 ${has ? "bg-[var(--panel)]" : "bg-[var(--panel)]/50"}`}
                >
                  <PetImage speciesId={sp.id} variant={v} size={72} silhouette={!has} />
                  <span className={`text-xs font-bold ${has ? "" : "text-[var(--dim)]"}`}>
                    {VARIANT_LABEL[v]}
                    {has ? "" : " · 未收集"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
