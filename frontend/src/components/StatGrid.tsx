import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Stat {
  label: string;
  value: string;
  /** Contexto do número, como a base de comparação. */
  detail?: string;
  tone?: "positive" | "negative";
}

const tones = { positive: "text-[var(--dashboard-profit)]", negative: "text-[var(--dashboard-loss)]" };

/** Números da página em cards iguais aos do dashboard. O primeiro é o principal e ocupa mais largura. */
export function StatGrid({ stats, loading, label }: { stats: Stat[]; loading?: boolean; label: string }) {
  // Mesmo tamanho na linha toda: o maior valor precisa caber no card, sem reticências.
  const longest = Math.max(...stats.map((stat) => stat.value.length));
  const size = { fontSize: `clamp(15px, ${(100 / (longest * 0.58)).toFixed(2)}cqw, ${stats.length === 6 ? 18 : 25}px)` };
  return (
    <dl aria-label={label} className={cn("grid grid-cols-2 gap-3", stats.length === 6 ? "sm:grid-cols-3 xl:grid-cols-6" : "lg:grid-cols-[1.5fr_1fr_1fr_1fr]")}>
      {stats.map((stat) => (
        <div key={stat.label} className="@container min-w-0 rounded-md bg-card px-4 py-3.5 text-card-foreground">
          <dt className="text-xs font-medium text-muted-foreground">{stat.label}</dt>
          <dd className="mt-1.5">
            {loading ? <Skeleton className="h-8 w-28" /> : (
              <span style={size} className={cn("block whitespace-nowrap font-semibold leading-8 tabular-nums", stat.tone && tones[stat.tone])}>{stat.value}</span>
            )}
            {stat.detail && !loading && <span className="block text-xs leading-4 text-muted-foreground tabular-nums">{stat.detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
