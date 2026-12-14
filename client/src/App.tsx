import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BookOpenCheck,
Cookie,
Egg,
Gift,
LayoutGrid,
PawPrint,
Sparkles,
Store,
Swords,
Trophy,
} from "lucide-react";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import { Intro } from "./components/Intro";
import { Battle } from "./components/Battle";
import { Pets } from "./components/Pets";
import { Hatch } from "./components/Hatch";
import { Dex } from "./components/Dex";
import { WrongBook } from "./components/WrongBook";
import { Arena } from "./components/Arena";
import { BallIcon } from "./components/PetStats";
import type { Mode } from "./data/game";

type Tab = "battle" | "arena" | "pets" | "hatch" | "dex" | "wrong";

const TABS: { id: Tab; label: string; icon: typeof Swords }[] = [
  { id: "battle", label: "战斗", icon: Swords },
  { id: "arena", label: "对战", icon: Trophy },
  { id: "pets", label: "宠物", icon: PawPrint },
  { id: "hatch", label: "补给", icon: Store },
  { id: "dex", label: "图鉴", icon: LayoutGrid },
  { id: "wrong", label: "错题", icon: BookOpenCheck },
];

export function App() {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [tab, setTab] = useState<Tab>("battle");
  const [startSignal, setStartSignal] = useState<{ mode: Mode; nonce: number } | null>(null);

  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const claim = useMutation({
    mutationFn: () => api.claimDaily({}),
    onError: () => {},
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["state"] }),
  });

  const data = state.data;

  // Loading screen -> opening animation -> title screen, then the game.
  if (!started) {
    return (
      <Intro
        data={data}
        isError={state.isError}
        onRetry={() => state.refetch()}
        onStart={() => setStarted(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      {/* resource bar */}
      <header className="sticky top-0 z-20 bg-[var(--bg)] pt-safe">
        <div className="flex items-center gap-2 px-4 py-2.5">
          <span className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-sm font-bold" aria-label={`星尘 ${data?.player.stardust ?? 0}`}>
            <Sparkles size={15} className="text-[var(--amber)]" aria-hidden />
            <span className="font-display">{data?.player.stardust ?? "—"}</span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-sm font-bold" aria-label={`宠物粮 ${data?.player.feed ?? 0}`}>
            <Cookie size={15} className="text-[var(--mint)]" aria-hidden />
            <span className="font-display">{data?.player.feed ?? "—"}</span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-sm font-bold" aria-label={`精灵蛋 ${data?.player.eggs ?? 0}`}>
            <Egg size={15} className="text-[var(--accent)]" aria-hidden />
            <span className="font-display">{data?.player.eggs ?? "—"}</span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-sm font-bold" aria-label={`咿呀球 ${data?.player.balls ?? 0}`}>
            <BallIcon size={16} />
            <span className="font-display">{data?.player.balls ?? "—"}</span>
          </span>
          <span className="flex-1" />
          {data?.player.canClaimDaily && (
            <button
              type="button"
              onClick={() => claim.mutate()}
              disabled={claim.isPending}
              className="anim-pop flex items-center gap-1 rounded-full bg-[var(--amber)] px-3 py-1.5 text-sm font-bold text-[#3a2703]"
            >
              <Gift size={15} aria-hidden /> 每日奖励
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pt-2 pb-28">
        {state.isError && (
          <div className="py-10 text-center">
            <p className="text-[var(--coral)]">游戏数据加载失败。</p>
            <button
              type="button"
              onClick={() => state.refetch()}
              className="mt-2 rounded-xl bg-[var(--surface)] px-4 py-2 font-semibold"
            >
              重新加载
            </button>
          </div>
        )}
        {data && (
          <>
            {tab === "battle" && (
              <Battle
                state={data}
                startSignal={startSignal}
                onGoPets={() => setTab("pets")}
              />
            )}
            {tab === "arena" && <Arena state={data} />}
            {tab === "pets" && <Pets state={data} />}
            {tab === "hatch" && <Hatch state={data} />}
            {tab === "dex" && <Dex state={data} />}
            {tab === "wrong" && (
              <WrongBook
                state={data}
                onReview={() => {
                  setStartSignal({ mode: "review", nonce: Date.now() });
                  setTab("battle");
                }}
              />
            )}
          </>
        )}
      </main>

      {/* bottom tab bar */}
      <nav aria-label="游戏导航" className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
        <div className="mx-auto grid max-w-2xl grid-cols-6">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const badge = t.id === "wrong" ? (data?.wrong.length ?? 0) : 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-xs font-semibold ${
                  active ? "text-[var(--accent)]" : "text-[var(--dim)]"
                }`}
              >
                <Icon size={22} aria-hidden />
                {t.label}
                {badge > 0 && (
                  <span className="absolute top-1 right-1/2 translate-x-5 rounded-full bg-[var(--coral)] px-1.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
