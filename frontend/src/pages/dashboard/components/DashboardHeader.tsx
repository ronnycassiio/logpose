import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { fmtFull } from "@/utils/format";
import { RiEditLine, RiEyeLine, RiEyeOffLine, RiPaletteLine } from "@remixicon/react";

const revenueGoal = 1_000_000;

function formatRevenueProgress(amount: number) {
  const absolute = Math.abs(amount);
  if (absolute < 1_000) return fmtFull(amount);
  const [divisor, suffix]: [number, string] = absolute >= 1_000_000_000 ? [1_000_000_000, "B"] :
    absolute >= 1_000_000 ? [1_000_000, "M"] : [1_000, "K"];
  const whole = Math.floor(absolute / divisor);
  return `${amount < 0 ? "-" : ""}R$ ${whole}${suffix}`;
}

interface DashboardHeaderProps {
  editing: boolean;
  onToggleEditor: () => void;
  metricsHidden: boolean;
  onToggleMetrics: () => void;
  lifetimeRevenue?: number;
  userName?: string;
}

export function DashboardHeader({ editing, onToggleEditor, metricsHidden, onToggleMetrics, lifetimeRevenue, userName }: DashboardHeaderProps) {
  const { isDark, setDark } = useTheme();
  const progress = Math.max(0, Math.min(lifetimeRevenue ?? 0, revenueGoal));
  const editLabel = editing ? "Fechar edição" : "Personalizar dashboard";
  const eyeLabel = metricsHidden ? "Mostrar métricas" : "Ocultar métricas";
  const themeLabel = isDark ? "Ativar tema claro" : "Ativar tema escuro";
  const initials = userName?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-7 gap-y-3 rounded-lg bg-card px-4 py-3 text-card-foreground">
      <div className="flex flex-wrap items-center gap-1">
        <h1 className="mr-2 text-lg font-semibold tracking-tight sm:text-xl">Dashboard principal</h1>
        <Button variant="ghost" size="icon-sm" type="button" title={eyeLabel} aria-label={eyeLabel}
          aria-pressed={metricsHidden} onClick={onToggleMetrics}>
          {metricsHidden ? <RiEyeOffLine /> : <RiEyeLine />}
        </Button>
        <Button variant="ghost" size="icon-sm" type="button" title={themeLabel} aria-label={themeLabel}
          onClick={() => setDark(!isDark)}><RiPaletteLine /></Button>
        <Button variant={editing ? "secondary" : "ghost"} size="icon-sm" type="button" title={editLabel}
          aria-label={editLabel} aria-expanded={editing} aria-controls={editing ? "dashboard-editor" : undefined}
          onClick={onToggleEditor}><RiEditLine /></Button>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3">
        <div className="w-64 max-w-full">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 text-xs">
            <span className="font-medium">Faturamento acumulado</span>
            <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums" title={metricsHidden || lifetimeRevenue === undefined ? undefined : fmtFull(lifetimeRevenue)}>
              {metricsHidden ? "****" : lifetimeRevenue === undefined ? "—" : formatRevenueProgress(lifetimeRevenue)}
              <span className="text-muted-foreground"> / {formatRevenueProgress(revenueGoal)}</span>
            </span>
          </div>
          {metricsHidden || lifetimeRevenue === undefined
            ? <div aria-hidden="true" className="h-1.5 rounded-full bg-muted" />
            : <div role="progressbar" aria-label="Meta de faturamento acumulado de um milhão de reais"
                aria-valuenow={progress} aria-valuemax={revenueGoal} aria-valuetext={fmtFull(lifetimeRevenue)}
                className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: progress / revenueGoal * 100 + "%" }} />
              </div>}
        </div>
        {userName && <div className="flex min-w-0 items-center gap-2 border-l border-border pl-4">
          <span className="max-w-36 truncate text-sm font-medium" title={userName}>{userName}</span>
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{initials}</span>
        </div>}
      </div>
    </header>
  );
}
