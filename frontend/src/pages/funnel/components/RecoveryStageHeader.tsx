import { fmtDecimal } from "@/utils/format";
import type { FunnelProduct } from "@/services/funnel";

function formatNumber(v: number): string {
  if (v >= 1_000_000) return `${fmtDecimal(v / 1_000_000)} mi`;
  if (v >= 1000) return `${fmtDecimal(v / 1000)} mil`;
  return v.toLocaleString("pt-BR");
}

function formatCurrency(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface RecoveryStageHeaderProps {
  stages: FunnelProduct["stages"];
  hoveredIndex: number | null;
  getConversion: (i: number) => number | null;
}

export function RecoveryStageHeader({
  stages, hoveredIndex, getConversion,
}: RecoveryStageHeaderProps) {
  return (
    <div
      className="grid border-b border-border/30 w-full"
      style={{ gridTemplateColumns: `repeat(${stages.length}, 1fr)` }}
    >
      {stages.map((stage, i) => {
        const conversion = getConversion(i);
        const isHovered = hoveredIndex === i;
        return (
          <div
            key={stage.name}
            className={`
              px-4 py-3 border-r border-border/20 last:border-r-0
              transition-colors duration-150
              ${isHovered ? "bg-muted/40" : ""}
            `}
          >
            <p className="text-xs text-muted-foreground font-medium truncate mb-0.5">
              {stage.name}
            </p>
            <p className="text-lg font-semibold tabular-nums leading-tight">
              {formatNumber(stage.value)}
            </p>
            {stage.revenue != null && stage.revenue > 0 && (
              <p className="text-xs tabular-nums text-muted-foreground">
                {formatCurrency(stage.revenue)}
              </p>
            )}
            {conversion !== null && (
              <p
                className="mt-0.5 text-xs tabular-nums text-muted-foreground"
              >
                {fmtDecimal(conversion)}% avançaram
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
