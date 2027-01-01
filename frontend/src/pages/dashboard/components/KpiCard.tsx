import { Card, CardContent } from "@/components/ui/card";
import type { RemixiconComponentType } from "@remixicon/react";
import { cn } from "@/lib/utils";
import { useValueDisplay } from "@/contexts/ValueDisplayContext";
import { fmtFull } from "@/utils/format";

interface KpiCardProps {
  title: string;
  value: string;
  rawValue?: number;
  subtitle?: string;
  explanation?: string;
  icon?: RemixiconComponentType;
  trend?: {
    value: number;
    positive: boolean;
  };
  variant?: "default" | "primary" | "success" | "destructive" | "profit" | "loss";
}

const variantStyles = {
  default: "text-[color:var(--dashboard-metric-text,var(--foreground))]",
  primary: "text-primary",
  success: "text-[var(--color-success)]",
  destructive: "text-destructive",
  profit: "text-[var(--dashboard-profit)]",
  loss: "text-[var(--dashboard-loss)]",
};

export function KpiCard({
  title,
  value,
  rawValue,
  subtitle,
  explanation,
  icon: Icon,
  trend,
  variant = "default",
}: KpiCardProps) {
  const { showFull } = useValueDisplay();
  const displayValue = showFull && rawValue != null ? fmtFull(rawValue) : value;
  const titleAttr = rawValue != null
    ? showFull ? value : fmtFull(rawValue)
    : value;
  const isLongValue = displayValue.length > 12;
  const statusColor = variant === "profit" || variant === "loss" ? variantStyles[variant] : "text-[color:var(--dashboard-metric-text,var(--muted-foreground))]";

  return (
    <Card className="min-w-0 gap-0 rounded-md border-0 py-0 shadow-none ring-0">
      <CardContent className="p-3.5 sm:px-4 sm:py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p data-dashboard-kpi-title className={cn("text-sm font-medium leading-snug",
              statusColor)} title={explanation}>
              {title}
            </p>
            <p
              data-dashboard-kpi-value
              className={cn(
                "font-semibold leading-tight tabular-nums truncate",
                isLongValue ? "text-sm sm:text-lg" : "text-xl sm:text-2xl",
                variantStyles[variant],
              )}
              title={titleAttr}
            >
              {displayValue}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
            )}
            {trend && (
              <div className="flex items-center gap-1">
                <span
                  className={cn(
                    "text-xs font-medium",
                    trend.positive ? "text-[var(--color-success)]" : "text-destructive"
                  )}
                >
                  {trend.positive ? "↑" : "↓"} {Math.abs(trend.value).toFixed(2)}%
                </span>
                <span className="text-xs text-muted-foreground">vs período anterior</span>
              </div>
            )}
          </div>
          {Icon && <Icon aria-hidden="true" className={cn("size-4 shrink-0", statusColor)} />}
        </div>
      </CardContent>
    </Card>
  );
}
