import { fmtDecimal } from "@/utils/format";
import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FunnelProduct } from "@/services/funnel";

// Theme madeira bar colors - distinct enough for comparison
const BAR_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
];

function formatNumber(v: number): string {
  if (v >= 1_000_000) return `${fmtDecimal(v / 1_000_000)} mi`;
  if (v >= 1000) return `${fmtDecimal(v / 1000)} mil`;
  return v.toLocaleString("pt-BR");
}

interface CompareBarChartProps {
  funnels: FunnelProduct[];
  anchor: string;
}

export function CompareBarChart({ funnels, anchor }: CompareBarChartProps) {
  const allStages = useMemo(() => {
    const stageSet = new Set<string>();
    funnels.forEach((f) => f.stages.forEach((s) => stageSet.add(s.name)));
    return Array.from(stageSet);
  }, [funnels]);

  if (funnels.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-16">
          <p className="text-sm text-muted-foreground">
            Selecione produtos para comparar
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3 pt-4 px-5">
        <CardTitle className="text-base">Comparativo por etapa</CardTitle>
      </CardHeader>
      <CardContent className="px-5 pb-5 space-y-5">
        {allStages.map((stageName) => (
          <StageComparison
            key={stageName}
            stageName={stageName}
            funnels={funnels}
            allStages={allStages}
            anchor={anchor}
          />
        ))}

        {/* Legend */}
        <div className="flex flex-wrap gap-4 pt-2 border-t border-border/60">
          {funnels.map((f, i) => (
            <div key={f.productId} className="flex items-center gap-2">
              <div
                className="size-3 rounded-full"
                style={{ backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }}
              />
              <span className="text-xs text-muted-foreground">
                {f.productName}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function StageComparison({
  stageName, funnels, allStages, anchor,
}: {
  stageName: string;
  funnels: FunnelProduct[];
  allStages: string[];
  anchor: string;
}) {
  const maxVal = useMemo(() => {
    let max = 0;
    funnels.forEach((f) => {
      const val = f.stages.find((s) => s.name === stageName)?.value || 0;
      if (val > max) max = val;
    });
    return max || 1;
  }, [funnels, stageName]);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{stageName}</p>
      <div className="space-y-1.5">
        {funnels.map((f, fi) => {
          const stage = f.stages.find((s) => s.name === stageName);
          const value = stage?.value || 0;
          const widthPct = (value / maxVal) * 100;
          const color = BAR_COLORS[fi % BAR_COLORS.length];

          // Conversion
          const stageIdx = allStages.indexOf(stageName);
          let conv: number | null = null;
          if (stageIdx > 0) {
            const baseName =
              anchor === "previous" ? allStages[stageIdx - 1] : anchor;
            const baseVal =
              f.stages.find((s) => s.name === baseName)?.value || 0;
            conv = baseVal > 0 ? (value / baseVal) * 100 : null;
          }

          return (
            <div key={f.productId} className="flex items-center gap-3 text-sm tabular-nums">
              <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full" style={{ width: `${Math.max(widthPct, 1)}%`, backgroundColor: color }} />
              </span>
              <span className="w-16 text-right font-medium">{formatNumber(value)}</span>
              <span className="w-16 text-right text-muted-foreground">{conv === null ? "" : `${fmtDecimal(conv)}%`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
