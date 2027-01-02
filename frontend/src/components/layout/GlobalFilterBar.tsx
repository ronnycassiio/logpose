import { useState } from "react";
import { RiArrowDownSLine } from "@remixicon/react";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FilterField, FilterSelect } from "@/components/FilterPanel";
import { fmtFull } from "@/utils/format";
import { platformNames } from "@/utils/platforms";
import { ProductSelect } from "@/components/ProductSelect";
import { AdAccountFilter } from "@/pages/dashboard/components/AdAccountFilter";
import { dashboardFilterDefaults, type DashboardFilters, type DatePreset } from "@/hooks/use-dashboard";
import type { FacebookAccountAPI } from "@/services/integrations";
import type { CompanySettings } from "@/types/company";
import type { UpsellOption } from "@/types/sale";

const presetLabels: Record<DatePreset, string> = {
  all: "Máximo",
  today: "Hoje",
  yesterday: "Ontem",
  "7d": "Últimos 7 dias",
  this_month: "Este mês",
  last_month: "Mês passado",
  custom: "Personalizado",
};

interface GlobalFilterBarProps {
  filters: DashboardFilters;
  onFiltersChange: (filters: DashboardFilters) => void;
  settings: CompanySettings | null;
  products: { id: number; name: string }[];
  upsells: UpsellOption[];
  platforms: { value: string; label: string }[];
  accounts: { slug: string; name: string; platform: string }[];
  adAccounts: FacebookAccountAPI[];
  adAccountsLoading: boolean;
  adAccountsError: boolean;
  trafficSources: string[];
  updatedAt?: number;
  metricsHidden: boolean;
  onRefresh: () => Promise<void>;
}

export function GlobalFilterBar({
  filters, onFiltersChange, settings, products, upsells, platforms, accounts,
  adAccounts, adAccountsLoading, adAccountsError, trafficSources, updatedAt, metricsHidden, onRefresh,
}: GlobalFilterBarProps) {
  const [expanded, setExpanded] = useState(false);

  const opCostsTotal = settings?.operational_costs.reduce((sum, cost) => sum + cost.amount, 0) ?? 0;
  const activeCount = [
    filters.datePreset !== "today", filters.product !== "all", filters.platform !== "all",
    filters.accountSlug !== "all", filters.metaAccountIds !== null, filters.trafficSource !== null,
    filters.opCostsEnabled,
  ].filter(Boolean).length;

  const select = (label: string, value: string, onChange: (value: string) => void, options: { value: string; label: string }[]) =>
    <FilterSelect label={label} value={value} onChange={onChange} options={options} />;

  return (
    <section aria-label="Resumo" className="grid gap-2 text-foreground">
      <div className="flex flex-wrap items-center gap-2">
        {select("Período", filters.datePreset, datePreset => onFiltersChange({ ...filters, datePreset: datePreset as DatePreset }),
          Object.entries(presetLabels).map(([value, label]) => ({ value, label })))}
        {filters.datePreset === "custom" && <>
          <Input type="date" aria-label="Data inicial" value={filters.dateStart} className="w-36 bg-card"
            onChange={e => onFiltersChange({ ...filters, dateStart: e.target.value })} />
          <Input type="date" aria-label="Data final" value={filters.dateEnd} min={filters.dateStart} className="w-36 bg-card"
            onChange={e => onFiltersChange({ ...filters, dateEnd: e.target.value })} />
        </>}
        <AdAccountFilter accounts={adAccounts} selected={filters.metaAccountIds} loading={adAccountsLoading}
          error={adAccountsError} onApply={metaAccountIds => onFiltersChange({ ...filters, metaAccountIds })} />
        {select("Fonte", filters.trafficSource === null ? "all" : `source:${filters.trafficSource}`,
          value => onFiltersChange({ ...filters, trafficSource: value === "all" ? null : value.slice(7) }),
          [{ value: "all", label: "Todas" }, ...trafficSources.map(source => ({ value: `source:${source}`, label: source }))])}
        {select("Plataforma", filters.platform, platform => onFiltersChange({ ...filters, platform }),
          [{ value: "all", label: "Todas" }, ...platforms])}
        <FilterField label="Produto">
          <ProductSelect value={filters.product} products={products} upsells={upsells} className="w-auto"
            onValueChange={product => onFiltersChange({ ...filters, product })} />
        </FilterField>
        <Button variant="ghost" className="text-muted-foreground" aria-expanded={expanded} aria-controls="dashboard-extra-filters"
          onClick={() => setExpanded(value => !value)}>Mais filtros <RiArrowDownSLine className={expanded ? "rotate-180" : ""} /></Button>
        {activeCount > 0 && <Button variant="ghost" className="text-muted-foreground"
          onClick={() => onFiltersChange(dashboardFilterDefaults)}>Limpar</Button>}
        <div className="ml-auto flex items-center gap-2">
          {updatedAt !== undefined && <span className="text-xs tabular-nums text-muted-foreground">Atualizado às {new Date(updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>}
          <RefreshButton onRefresh={onRefresh} label="Atualizar" />
        </div>
      </div>
      <div id="dashboard-extra-filters" hidden={!expanded}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {select("Loja", filters.accountSlug, accountSlug => onFiltersChange({ ...filters, accountSlug }),
            [{ value: "all", label: "Todas" }, ...accounts.map(a => ({ value: a.slug, label: `${a.name} (${platformNames[a.platform] || a.platform})` }))])}
          <div className="flex min-h-8 items-center gap-2">
            <Label htmlFor="opcost-toggle" className="cursor-pointer font-normal text-muted-foreground">Deduzir custos gerais</Label>
            <Switch id="opcost-toggle" checked={filters.opCostsEnabled}
              onCheckedChange={opCostsEnabled => onFiltersChange({ ...filters, opCostsEnabled })} />
            {!metricsHidden && filters.opCostsEnabled && opCostsTotal > 0 &&
              <span className="text-xs font-medium tabular-nums text-destructive">-{fmtFull(opCostsTotal)}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
