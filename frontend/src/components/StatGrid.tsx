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

/** Números da página em uma faixa só, separados por um fio. O primeiro é o principal. */
export function StatGrid({ stats, loading, label }: { stats: Stat[]; loading?: boolean; label: string }) {
  // Mesmo tamanho na linha toda: o maior valor precisa caber, sem reticências.
  const longest = Math.max(...stats.map((stat) => stat.value.length));
  const size = { fontSize: `clamp(14px, ${(100 / (longest * 0.6)).toFixed(2)}cqw, 20px)` };
  return (
    <dl aria-label={label} className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border",
      stats.length === 6 ? "sm:grid-cols-3 xl:grid-cols-6" : "lg:grid-cols-4")}>
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 bg-card px-4 py-3 text-card-foreground">
          <dt className="truncate text-xs text-muted-foreground">{stat.label}</dt>
          <dd className="@container mt-1">
            {loading ? <Skeleton className="h-7 w-24" /> : (
              <span style={size} className={cn("block whitespace-nowrap font-semibold leading-7 tracking-[-0.01em] tabular-nums", stat.tone && tones[stat.tone])}>{stat.value}</span>
            )}
            {stat.detail && !loading && <span className="block truncate text-xs text-muted-foreground tabular-nums">{stat.detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
