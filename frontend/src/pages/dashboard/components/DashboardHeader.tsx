import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { fmtFull } from "@/utils/format";
import { RiEditLine, RiEyeLine, RiEyeOffLine, RiMoonLine, RiSunLine } from "@remixicon/react";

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

  const known = !metricsHidden && lifetimeRevenue !== undefined;
  const share = progress / revenueGoal * 100;

  return (
    <header className="flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-3 text-foreground">
      <div className="flex items-center gap-0.5 text-muted-foreground">
        <h1 className="mr-2 text-lg font-semibold text-foreground">Dashboard principal</h1>
        <Button variant="ghost" size="icon-sm" type="button" title={eyeLabel} aria-label={eyeLabel}
          aria-pressed={metricsHidden} onClick={onToggleMetrics}>
          {metricsHidden ? <RiEyeOffLine /> : <RiEyeLine />}
        </Button>
        <Button variant="ghost" size="icon-sm" type="button" title={themeLabel} aria-label={themeLabel}
          onClick={() => setDark(!isDark)}>{isDark ? <RiSunLine /> : <RiMoonLine />}</Button>
        <Button variant={editing ? "secondary" : "ghost"} size="icon-sm" type="button" title={editLabel}
          aria-label={editLabel} aria-expanded={editing} aria-controls={editing ? "dashboard-editor" : undefined}
          onClick={onToggleEditor}><RiEditLine /></Button>
      </div>
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-3 text-xs">
          <span className="text-muted-foreground">Faturamento acumulado</span>
          <div role={known ? "progressbar" : undefined} aria-label={known ? "Meta de faturamento acumulado de um milhão de reais" : undefined}
            aria-valuenow={known ? progress : undefined} aria-valuemax={known ? revenueGoal : undefined} aria-valuetext={known ? fmtFull(lifetimeRevenue) : undefined}
            className="h-1 w-28 overflow-hidden rounded-full bg-border max-sm:hidden">
            {known && <div className="h-full rounded-full bg-primary" style={{ width: share + "%" }} />}
          </div>
          <span className="whitespace-nowrap tabular-nums" title={known ? fmtFull(lifetimeRevenue) : undefined}>
            <span className="font-medium">{metricsHidden ? "****" : lifetimeRevenue === undefined ? "—" : formatRevenueProgress(lifetimeRevenue)}</span>
            <span className="text-muted-foreground"> de {formatRevenueProgress(revenueGoal)}</span>
          </span>
        </div>
        {userName && <span title={userName} aria-label={userName} role="img"
          className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-medium text-accent-foreground">{initials}</span>}
      </div>
    </header>
  );
}
