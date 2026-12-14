import { BookOpenCheck, Swords } from "lucide-react";
import { QUESTION_BY_ID, type AnyQ } from "../data/questions";
import type { ApiResponse, api } from "../api";

type GameState = ApiResponse<typeof api, "getState">;

const MODE_LABEL: Record<string, string> = {
  listening: "听力",
  speed: "抢答",
  dialogue: "对话",
};

function summary(q: AnyQ): string {
  if (q.mode === "listening") return q.sentence;
  if (q.mode === "speed") return q.zh;
  return q.npc;
}

export function WrongBook({
  state,
  onReview,
}: {
  state: GameState;
  onReview: () => void;
}) {
  const wrong = state.wrong;
  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-2xl bg-[var(--surface)] p-4">
        <h3 className="font-display flex items-center gap-2 text-xl font-bold">
          <BookOpenCheck className="text-[var(--amber)]" aria-hidden /> 错题本
        </h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          战斗中答错的题会自动记到这里。开一场复习战把它们逐个打回来——在复习战里答对（不用提示揭示答案），这道题就出师了。
        </p>
        <button
          type="button"
          onClick={onReview}
          disabled={wrong.length === 0}
          className="font-display mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--amber)] py-3 text-lg font-bold text-[#3a2703] disabled:opacity-40"
        >
          <Swords size={20} aria-hidden /> 开始复习战（{wrong.length} 题）
        </button>
      </section>

      {wrong.length === 0 ? (
        <p className="rounded-2xl bg-[var(--surface)] p-4 text-center text-[var(--dim)]">
          错题本是空的。去打几场战斗，答错的题会出现在这里。
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="错题列表">
          {wrong.map((w) => {
            const q = QUESTION_BY_ID[w.questionId];
            if (!q) return null;
            return (
              <li key={w.questionId} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3">
                <span className="shrink-0 rounded-full bg-[var(--coral)]/15 px-2 py-1 text-xs font-bold text-[var(--coral)]">
                  {MODE_LABEL[w.mode] ?? w.mode}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{summary(q)}</span>
                <span className="shrink-0 text-xs text-[var(--dim)]">错 {w.wrongCount} 次</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
