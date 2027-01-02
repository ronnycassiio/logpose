import { useState } from "react";
import { RiArrowDownSLine, RiCloseLine } from "@remixicon/react";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

const triggerStyle = "w-full min-w-0 text-[12px] data-[size=default]:h-9";
const labelStyle = "text-xs text-muted-foreground";
const fieldStyle = "grid min-w-0 gap-1";
const platformLabels: Record<string, string> = { kiwify: "Kiwify", payt: "PayT", api: "API", yampi: "Yampi", zedy: "Zedy" };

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

  return (
    <section aria-labelledby="dashboard-summary" className="rounded-lg bg-card text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id="dashboard-summary" className="text-base font-semibold">Resumo</h2>
        <div className="flex flex-wrap items-center gap-3">
          {updatedAt !== undefined && <span className="text-xs text-muted-foreground">Atualizado às {new Date(updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>}
          <RefreshButton onRefresh={onRefresh} label="Atualizar" showLabel className="h-9 min-w-28 border-transparent bg-primary text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground dark:border-transparent dark:bg-[var(--dashboard-action)] dark:text-white dark:hover:bg-[#1a66df]" />
        </div>
      </div>
      <div className="grid gap-2.5 px-4 pb-2 pt-3.5">
        <div className="grid grid-cols-2 items-start gap-3 md:grid-cols-3 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1.15fr]">
          <div className={fieldStyle}>
            <Label htmlFor="dashboard-period" className={labelStyle}>Período de visualização</Label>
            <Select value={filters.datePreset} onValueChange={datePreset => onFiltersChange({ ...filters, datePreset: datePreset as DatePreset })}>
              <SelectTrigger id="dashboard-period" className={triggerStyle}><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(presetLabels).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <AdAccountFilter accounts={adAccounts} selected={filters.metaAccountIds} loading={adAccountsLoading}
            error={adAccountsError} onApply={metaAccountIds => onFiltersChange({ ...filters, metaAccountIds })} />
          <div className={fieldStyle}>
            <Label htmlFor="dashboard-traffic-source" className={labelStyle}>Fonte de tráfego</Label>
            <Select value={filters.trafficSource === null ? "all" : `source:${filters.trafficSource}`}
              onValueChange={value => onFiltersChange({ ...filters, trafficSource: value === "all" ? null : value.slice(7) })}>
              <SelectTrigger id="dashboard-traffic-source" className={triggerStyle}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {trafficSources.map(source => <SelectItem key={source} value={`source:${source}`}>{source}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className={fieldStyle}>
            <Label htmlFor="dashboard-platform" className={labelStyle}>Plataforma</Label>
            <Select value={filters.platform} onValueChange={platform => onFiltersChange({ ...filters, platform })}>
              <SelectTrigger id="dashboard-platform" className={triggerStyle}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {platforms.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className={fieldStyle}>
            <Label htmlFor="dashboard-product" className={labelStyle}>Produto</Label>
            <ProductSelect id="dashboard-product" value={filters.product} products={products} upsells={upsells}
              className={triggerStyle} onValueChange={product => onFiltersChange({ ...filters, product })} />
          </div>
          {filters.datePreset === "custom" && <div className="col-span-full flex flex-wrap gap-2.5">
            <div className={fieldStyle}>
              <Label htmlFor="dashboard-start" className={labelStyle}>Data inicial</Label>
              <Input id="dashboard-start" type="date" value={filters.dateStart} className="h-9 w-36 text-[12px]"
                onChange={e => onFiltersChange({ ...filters, dateStart: e.target.value })} />
            </div>
            <div className={fieldStyle}>
              <Label htmlFor="dashboard-end" className={labelStyle}>Data final</Label>
              <Input id="dashboard-end" type="date" value={filters.dateEnd} min={filters.dateStart} className="h-9 w-36 text-[12px]"
                onChange={e => onFiltersChange({ ...filters, dateEnd: e.target.value })} />
            </div>
          </div>}
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {activeCount > 0 && <Button variant="ghost" size="sm" className="text-xs"
            onClick={() => onFiltersChange(dashboardFilterDefaults)}><RiCloseLine /> Limpar filtros</Button>}
          <Button variant="ghost" size="sm" className="text-xs" aria-expanded={expanded} aria-controls="dashboard-extra-filters"
            onClick={() => setExpanded(value => !value)}>Mais filtros <RiArrowDownSLine className={expanded ? "rotate-180" : ""} /></Button>
        </div>
        <div id="dashboard-extra-filters" hidden={!expanded}>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3 border-t py-3">
          <div className={`${fieldStyle} w-56 max-w-full`}>
            <Label htmlFor="dashboard-account" className={labelStyle}>Conta do checkout</Label>
            <Select value={filters.accountSlug} onValueChange={accountSlug => onFiltersChange({ ...filters, accountSlug })}>
              <SelectTrigger id="dashboard-account" className={triggerStyle}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as contas</SelectItem>
                {accounts.map(a => <SelectItem key={a.slug} value={a.slug}>{a.name} ({platformLabels[a.platform] || a.platform})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-h-9 items-center gap-2">
            <Label htmlFor="opcost-toggle" className="cursor-pointer text-xs">Deduzir custos gerais</Label>
            <Switch id="opcost-toggle" checked={filters.opCostsEnabled}
              onCheckedChange={opCostsEnabled => onFiltersChange({ ...filters, opCostsEnabled })} />
            {!metricsHidden && filters.opCostsEnabled && opCostsTotal > 0 &&
              <span className="text-xs font-semibold text-destructive">-R$ {opCostsTotal.toLocaleString("pt-BR")}</span>}
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
