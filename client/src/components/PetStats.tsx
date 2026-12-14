import { Heart, Sparkles } from "lucide-react";
import {
  PERSONALITY_BY_ID,
  SNACK_BY_ID,
  SPECIES_BY_ID,
  SPECIES_META,
  STAT_KEYS,
  STAT_LABEL,
  effectiveStats,
  statQuality,
  type OwnedPet,
} from "../data/game";

// The 咿呀球: a purple-and-white capture ball with a star button.
export function BallIcon({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="咿呀球"
      style={{ filter: "drop-shadow(0 4px 8px rgba(60,40,140,0.35))" }}
    >
      <circle cx="50" cy="50" r="46" fill="#f4f1ff" />
      <path d="M4 50 a46 46 0 0 1 92 0 z" fill="#7c5cff" />
      <path d="M14 30 a40 40 0 0 1 30 -22" stroke="rgba(255,255,255,0.55)" strokeWidth="7" strokeLinecap="round" fill="none" />
      <rect x="4" y="46" width="92" height="8" fill="#221a4e" />
      <circle cx="50" cy="50" r="14" fill="#221a4e" />
      <circle cx="50" cy="50" r="10" fill="#ffc93d" />
      <path
        d="M50 43 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7 z"
        fill="#7c5cff"
      />
    </svg>
  );
}

// Five-stat panel for one individual: rolled value, species range bar,
// personality arrows, overall roll quality, favorite snack and affection.
export function PetStats({ pet, compact = false }: { pet: OwnedPet; compact?: boolean }) {
  const meta = SPECIES_META[pet.speciesId];
  const pers = PERSONALITY_BY_ID[pet.personality];
  const eff = effectiveStats(pet);
  const quality = statQuality(pet);
  const fav = SNACK_BY_ID[pet.favSnack];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-xs font-bold text-[var(--accent)]">
          性格 · {pers?.label ?? pet.personality}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
            quality.label === "极品"
              ? "bg-[var(--amber)]/25 text-[var(--amber)]"
              : quality.label === "优秀"
                ? "bg-[var(--mint)]/20 text-[var(--mint)]"
                : "bg-[var(--panel)] text-[var(--dim)]"
          }`}
        >
          {quality.label === "极品" && <Sparkles size={11} className="mr-0.5 inline" aria-hidden />}
          个体评价 · {quality.label}
        </span>
        <span className="flex items-center gap-0.5 rounded-full bg-[var(--coral)]/12 px-2 py-0.5 text-xs font-bold text-[var(--coral)]">
          <Heart size={11} aria-hidden /> 好感 {pet.affection}
        </span>
        {!compact && pers && <span className="text-xs text-[var(--dim)]">{pers.desc}</span>}
      </div>
      <div className="mt-2 grid gap-1">
        {STAT_KEYS.map((k) => {
          const range = meta?.stats[k];
          const rolled = pet.stats[k];
          const pct = range
            ? Math.max(4, Math.min(100, ((rolled - range[0]) / Math.max(1, range[1] - range[0])) * 100))
            : 50;
          const isUp = pers?.up === k;
          const isDown = pers?.down === k;
          return (
            <div key={k} className="flex items-center gap-2 text-sm">
              <span className="w-9 shrink-0 font-semibold">{STAT_LABEL[k]}</span>
              <span className="font-display w-14 shrink-0 font-bold">
                {eff[k]}
                {isUp && <span className="ml-0.5 text-xs text-[var(--mint)]" aria-label="性格加成">▲</span>}
                {isDown && <span className="ml-0.5 text-xs text-[var(--coral)]" aria-label="性格减益">▼</span>}
              </span>
              <span
                className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--border)]"
                role="img"
                aria-label={`${STAT_LABEL[k]} ${eff[k]}，种族范围 ${range?.[0]} 到 ${range?.[1]}，个体值 ${rolled}`}
              >
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: isUp ? "var(--mint)" : isDown ? "var(--coral)" : "var(--accent)",
                  }}
                />
              </span>
              <span className="w-16 shrink-0 text-right text-xs text-[var(--dim)]">
                {range ? `${range[0]}–${range[1]}` : ""}
              </span>
            </div>
          );
        })}
      </div>
      {!compact && (
        <p className="mt-1.5 text-xs text-[var(--dim)]">
          条越满，个体值越接近种族上限。▲▼ 是性格「{pers?.label}」的影响（{pers && `${STAT_LABEL[pers.up]} +10% · ${STAT_LABEL[pers.down]} −10%`}）。
          {fav && (
            <>
              {" "}它最爱吃<b className="text-[var(--text)]">{fav.name}</b>。
            </>
          )}
        </p>
      )}
    </div>
  );
}

// One-line food preferences for a species: diet, likes, dislikes, prey.
export function DietLine({ speciesId }: { speciesId: string }) {
  const meta = SPECIES_META[speciesId];
  if (!meta) return null;
  const names = (ids: string[]) =>
    ids.map((id) => SNACK_BY_ID[id]?.name ?? id).join("、");
  return (
    <p className="text-xs leading-relaxed text-[var(--dim)]">
      <span className="font-bold text-[var(--text)]">{meta.diet}</span>
      {meta.carnivore && meta.prey && (
        <>
          {" "}· 最爱吃
          <b className="text-[var(--coral)]">{preyName(meta.prey)}</b>
          （活的！）
        </>
      )}
      {" "}· 喜欢 {names(meta.likes)} · 讨厌 {names(meta.dislikes)}
    </p>
  );
}

function preyName(speciesId: string): string {
  return SPECIES_BY_ID[speciesId]?.name ?? speciesId;
}
