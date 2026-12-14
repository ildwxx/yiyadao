import { Droplets, Sparkles } from "lucide-react";
import { renderSpeech } from "../data/speech";
import { PetImage } from "./PetImage";

// The face a pet makes when a worn achievement seals its mouth below its
// real level: huge watery eyes looking up at you, brows pleading, mouth
// trembling around words it is not allowed to say. Pure SVG sticker so it
// can sit on any species' portrait.
export function PleadingFace({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="幽怨乞求的眼神"
      className="drop-shadow-[0_2px_4px_rgba(34,26,78,0.35)]"
    >
      <circle cx="32" cy="32" r="29" fill="#fff6e3" stroke="#e8b34b" strokeWidth="2.5" />
      {/* pleading brows: raised toward the middle */}
      <path d="M14 22 Q21 15 28 20" fill="none" stroke="#7a5a2e" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 22 Q43 15 36 20" fill="none" stroke="#7a5a2e" strokeWidth="3" strokeLinecap="round" />
      {/* big watery eyes, pupils looking up at you */}
      <ellipse cx="21" cy="33" rx="6.5" ry="8" fill="#33241a" />
      <ellipse cx="43" cy="33" rx="6.5" ry="8" fill="#33241a" />
      <circle cx="19" cy="28.5" r="2.6" fill="#ffffff" />
      <circle cx="41" cy="28.5" r="2.6" fill="#ffffff" />
      <circle cx="23.5" cy="36" r="1.4" fill="#ffffff" opacity="0.85" />
      <circle cx="45.5" cy="36" r="1.4" fill="#ffffff" opacity="0.85" />
      {/* tears welling at the lower lids */}
      <path d="M15 40 Q21 44 27 40 Q21 46 15 40Z" fill="#7cc4ff" opacity="0.9" />
      <path d="M37 40 Q43 44 49 40 Q43 46 37 40Z" fill="#7cc4ff" opacity="0.9" />
      <path className="anim-tear" d="M13 42 q-2.5 4 0 6 q2.5-2 0-6Z" fill="#4da3ff" />
      {/* blush + trembling wavy mouth, holding words in */}
      <ellipse cx="13" cy="45" rx="4.5" ry="2.6" fill="#ffb3c2" opacity="0.8" />
      <ellipse cx="51" cy="45" rx="4.5" ry="2.6" fill="#ffb3c2" opacity="0.8" />
      <path
        d="M25 50 q2.3-2.6 4.7 0 q2.3 2.6 4.6 0 q2.3-2.6 4.7 0"
        fill="none"
        stroke="#a05a4a"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

// A pet trying to talk. Words it learned from the player come out clean;
// words it has never seen collapse into an embarrassed stutter, sweat and
// a little wiggle included. If it is wearing a speech achievement, its
// speech is sealed into that mode; if the mode is below its real level
// (suppressed), it slips, swallows the word, and pleads with its eyes.
export function SpeechBubble({
  line,
  vocab,
  speciesId,
  variant,
  avatarSize = 44,
  caption,
  mode = null,
  suppressed = false,
}: {
  line: string;
  vocab: Set<string>;
  speciesId?: string;
  variant?: number;
  avatarSize?: number;
  caption?: string;
  mode?: number | null;
  suppressed?: boolean;
}) {
  const { tokens, embarrassed } = renderSpeech(line, vocab, { mode, suppressed });
  const spoken = tokens.map((t) => t.text).join("");
  return (
    <div className="flex items-start gap-2">
      {speciesId ? (
        <div className={`relative shrink-0 ${suppressed ? "anim-plead" : embarrassed ? "anim-wiggle" : ""}`}>
          <PetImage speciesId={speciesId} variant={variant ?? 0} size={avatarSize} rounded="rounded-full" />
          {suppressed && (
            <span className="absolute -right-1.5 -bottom-1.5">
              <PleadingFace size={Math.round(avatarSize * 0.62)} />
            </span>
          )}
        </div>
      ) : (
        suppressed && (
          <span className="anim-plead shrink-0">
            <PleadingFace size={avatarSize} />
          </span>
        )
      )}
      <div className="relative min-w-0 flex-1">
        <div
          className={`rounded-2xl rounded-tl-md bg-[var(--panel)] px-3 py-2 ${
            suppressed ? "border-2 border-dashed border-[var(--coral)]/60" : ""
          }`}
          role="status"
          aria-label={`宠物说：${spoken}${
            suppressed
              ? "（它明明会说，却被佩戴的成就封住了嘴，幽怨地看着你）"
              : embarrassed
                ? "（有些词它还不会说，结巴了）"
                : ""
          }`}
        >
          <p className="font-display text-base leading-snug font-semibold break-words">
            {tokens.map((t, i) =>
              t.known ? (
                <span key={i}>{t.text}</span>
              ) : (
                <span key={i} className={t.slip ? "text-[var(--coral)] italic" : "text-[var(--dim)] italic"}>
                  {t.text}
                </span>
              ),
            )}
            {embarrassed && !suppressed && (
              <Droplets size={15} className="ml-1 inline text-[#4da3ff]" aria-hidden />
            )}
            {mode !== null && mode >= 5 && (
              <Sparkles size={15} className="ml-1 inline text-[var(--amber)]" aria-hidden />
            )}
          </p>
          {suppressed && (
            <p className="mt-0.5 text-xs font-semibold text-[var(--coral)]">
              它憋得眼泪汪汪，幽怨地看着你——明明会说，却不让它说……
            </p>
          )}
          {caption && <p className="mt-0.5 text-xs text-[var(--dim)]">{caption}</p>}
        </div>
      </div>
    </div>
  );
}
