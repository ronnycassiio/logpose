import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Metric {
  label: string;
  value: string;
  /** Contexto curto do número, como o valor em reais de uma contagem. */
  detail?: string;
  /** Cor só quando o número pede atenção ou é resultado positivo. */
  tone?: "positive" | "negative";
}

/**
 * Resumo da página em um único painel. O primeiro número é o principal e ganha mais espaço;
 * os demais ficam na mesma linha para comparar de relance.
 */
export function MetricStrip({ metrics, loading, label }: { metrics: Metric[]; loading?: boolean; label: string }) {
  const [main, ...rest] = metrics;
  const tone = (metric: Metric) => metric.tone === "positive" ? "text-[var(--color-success)]" : metric.tone === "negative" ? "text-destructive" : "";
  return (
    <dl aria-label={label} className="grid overflow-hidden rounded-lg bg-card text-card-foreground lg:grid-cols-[minmax(15rem,1.1fr)_3fr]">
      <div className="flex flex-col justify-center gap-1 px-5 py-5">
        <dt className="text-sm text-muted-foreground">{main.label}</dt>
        <dd>
          {loading ? <Skeleton className="h-9 w-40" /> : <span className={cn("block text-3xl font-semibold tracking-tight tabular-nums", tone(main))}>{main.value}</span>}
          {main.detail && !loading && <span className="mt-1 block text-sm text-muted-foreground">{main.detail}</span>}
        </dd>
      </div>
      <div className="grid grid-cols-2 border-t sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] lg:border-l lg:border-t-0">
        {rest.map((metric) => (
          <div key={metric.label} className="flex flex-col gap-1 px-5 py-4">
            <dt className="text-sm text-muted-foreground">{metric.label}</dt>
            <dd>
              {loading ? <Skeleton className="h-6 w-20" /> : <span className={cn("block text-lg font-semibold tabular-nums", tone(metric))}>{metric.value}</span>}
              {!loading && metric.detail && <span className="block text-xs text-muted-foreground tabular-nums">{metric.detail}</span>}
            </dd>
          </div>
        ))}
      </div>
    </dl>
  );
}
