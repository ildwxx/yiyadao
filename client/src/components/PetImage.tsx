import { Sparkles } from "lucide-react";
import { SPECIES_BY_ID, variantFilter } from "../data/game";

// Renders a species' artwork in one of its three forms: 普通 (as drawn),
// 异色 (palette swap), 闪光 (different palette swap + glow ring + sparkles).
export function PetImage({
  speciesId,
  variant,
  size = 96,
  silhouette = false,
  bob = false,
  rounded = "rounded-2xl",
}: {
  speciesId: string;
  variant: number;
  size?: number;
  silhouette?: boolean;
  bob?: boolean;
  rounded?: string;
}) {
  const sp = SPECIES_BY_ID[speciesId];
  if (!sp) return null;
  const shiny = variant >= 2 && !silhouette;
  return (
    <div
      className={`relative shrink-0 ${bob ? "anim-bob" : ""}`}
      style={{ width: size, height: size }}
      aria-hidden={silhouette}
    >
      <img
        src={sp.img}
        alt={silhouette ? "尚未收集的宠物" : sp.name}
        draggable={false}
        className={`h-full w-full object-cover ${rounded}`}
        style={{
          filter: silhouette
            ? "grayscale(1) brightness(0.62) opacity(0.5)"
            : variantFilter(sp, variant),
          boxShadow: shiny
            ? "0 0 0 2px #ffc93d, 0 0 22px 4px rgba(255,201,61,0.55)"
            : undefined,
        }}
      />
      {shiny && (
        <>
          <Sparkles
            className="anim-sparkle absolute -top-1 -left-1 text-[#ffc93d]"
            size={18}
            aria-hidden
          />
          <Sparkles
            className="anim-sparkle absolute top-2 -right-1 text-white"
            size={14}
            style={{ animationDelay: "0.6s" }}
            aria-hidden
          />
          <Sparkles
            className="anim-sparkle absolute -bottom-1 right-3 text-[#7be3ff]"
            size={13}
            style={{ animationDelay: "1.15s" }}
            aria-hidden
          />
        </>
      )}
    </div>
  );
}

export function VariantBadge({ variant }: { variant: number }) {
  if (variant === 1)
    return (
      <span className="inline-flex items-center rounded-full bg-[#4da3ff]/20 px-2 py-0.5 text-xs font-semibold text-[#4da3ff]">
        异色
      </span>
    );
  if (variant >= 2)
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#ffc93d]/25 px-2 py-0.5 text-xs font-bold text-[#b8860b] dark:text-[#ffc93d]">
        <Sparkles size={12} aria-hidden /> 闪光
      </span>
    );
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--border)] px-2 py-0.5 text-xs font-medium text-[var(--dim)]">
      普通
    </span>
  );
}
