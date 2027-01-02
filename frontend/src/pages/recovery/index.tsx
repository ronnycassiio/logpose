import { useState, useEffect, useCallback } from "react";
import { RecoveryKpis } from "./components/RecoveryKpis";
import { RecoveryTable } from "./components/RecoveryTable";
import { ConfigDrawer } from "./components/ConfigDrawer";
import { useRecoveries } from "@/hooks/useRecoveries";
import { useChannelConfigs } from "@/hooks/useChannelConfigs";
import { fetchSalesFilterOptions } from "@/services/sales";
import { DateRangeFilter, type DateRangeState } from "@/components/DateRangeFilter";
import { FilterField, FilterPanel, FilterSelect } from "@/components/FilterPanel";
import { Page, PageHeader } from "@/components/PageHeader";
import { Panel, RankedList } from "@/components/Panel";
import { ProductSelect } from "@/components/ProductSelect";
import { Button } from "@/components/ui/button";
import { fmtFull, fmtNumber } from "@/utils/format";
import { platformNames } from "@/utils/platforms";
import { channelNames, typeLabels } from "./labels";
import type { ChannelConfig, CustomChannelPayload } from "@/services/recovery";
import type { SalesFilterOptions } from "@/types/sale";

export default function RecoveryPage() {
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRangeState>({
    preset: "today", startDate: "", endDate: "",
  });
  const [search, setSearch] = useState("");
  const [configOpen, setConfigOpen] = useState(false);
  const [filterOptions, setFilterOptions] = useState<SalesFilterOptions>({
    products: [], upsells: [], campaigns: [], platforms: [], accounts: [],
  });

  useEffect(() => {
    fetchSalesFilterOptions().then(setFilterOptions).catch(() => {});
  }, []);

  const { data, total, page, setPage, resetPage, isLoading, summary, reload } = useRecoveries({
    preset: dateRange.preset,
    dateStart: dateRange.preset === "custom" ? dateRange.startDate : undefined,
    dateEnd: dateRange.preset === "custom" ? dateRange.endDate : undefined,
    typeFilter,
    statusFilter,
    channelFilter,
    productId: productFilter,
    search: search || undefined,
    accountSlug: accountFilter,
  });

  useEffect(() => {
    resetPage();
  }, [typeFilter, statusFilter, channelFilter, productFilter, accountFilter, dateRange, search, resetPage]);

  const { configs, isSaving, save, addCustom, removeCustom } = useChannelConfigs();

  const handleSaveConfig = useCallback(async (updated: ChannelConfig[]) => {
    await save(updated);
    await reload();
  }, [save, reload]);

  const handleAddCustom = useCallback(async (payload: CustomChannelPayload) => {
    await addCustom(payload);
    await reload();
  }, [addCustom, reload]);

  const handleRemoveCustom = useCallback(async (channel: string) => {
    await removeCustom(channel);
    await reload();
  }, [removeCustom, reload]);

  const activeCount = [typeFilter, statusFilter, channelFilter, productFilter, accountFilter].filter((value) => value !== "all").length;
  const clear = () => [setTypeFilter, setStatusFilter, setChannelFilter, setProductFilter, setAccountFilter].forEach((reset) => reset("all"));
  const openTypes = Object.entries(summary?.open_by_type ?? {}).sort(([, a], [, b]) => b.amount - a.amount);
  const channelOptions = { ...channelNames, ...Object.fromEntries(configs.filter((row) => row.is_custom).map((row) => [row.channel, row.label || row.channel])) };
  const byChannel = Object.entries(summary?.by_channel ?? {}).filter(([, count]) => count > 0).sort(([, a], [, b]) => b - a);

  return (
    <Page>
      <PageHeader title="Recuperação"><Button variant="outline" className="h-8" onClick={() => setConfigOpen(true)}>Configurar canais</Button></PageHeader>
      <FilterPanel activeCount={activeCount} onClear={clear}>
        <FilterField label="Período"><DateRangeFilter value={dateRange} onChange={setDateRange} /></FilterField>
        <FilterSelect label="Motivo" value={typeFilter} onChange={setTypeFilter}
          options={[{ value: "all", label: "Todos" }, ...Object.entries(typeLabels).map(([value, label]) => ({ value, label }))]} />
        <FilterSelect label="Situação" value={statusFilter} onChange={setStatusFilter}
          options={[{ value: "all", label: "Todas" }, { value: "pending", label: "Em aberto" }, { value: "recovered", label: "Recuperada" }]} />
        <FilterSelect label="Canal" value={channelFilter} onChange={setChannelFilter}
          options={[{ value: "all", label: "Todos" }, ...Object.entries(channelOptions).map(([value, label]) => ({ value, label }))]} />
        <FilterSelect label="Loja" value={accountFilter} onChange={setAccountFilter}
          options={[{ value: "all", label: "Todas" }, ...filterOptions.accounts.map((row) => ({ value: row.slug, label: `${row.name} (${platformNames[row.platform] ?? row.platform})` }))]} />
        <FilterField label="Produto"><ProductSelect value={productFilter} onValueChange={setProductFilter} products={filterOptions.products} upsells={filterOptions.upsells} /></FilterField>
      </FilterPanel>

      <RecoveryKpis summary={summary} loading={isLoading} />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Onde o valor em aberto está parado">
          <RankedList empty="Nada em aberto neste período" items={openTypes.map(([type, row]) => ({
            key: type, label: typeLabels[type] ?? type, value: fmtFull(row.amount), weight: row.amount, detail: fmtNumber(row.count),
            selected: typeFilter === type, onSelect: () => setTypeFilter(typeFilter === type ? "all" : type),
          }))} />
        </Panel>
        <Panel title="Recuperadas por canal">
          {byChannel.length ? <dl className="px-4 pb-3 text-sm">
            {byChannel.map(([channel, count]) => <div key={channel} className="flex justify-between border-t py-2.5 first:border-t-0">
              <dt>{channelOptions[channel] ?? channel}</dt><dd className="font-medium tabular-nums">{fmtNumber(count)}</dd></div>)}
          </dl> : <p className="px-4 pb-5 pt-1 text-sm text-muted-foreground">Nenhuma venda recuperada neste período</p>}
        </Panel>
      </div>

      <RecoveryTable data={data} isLoading={isLoading} total={total} page={page} onPageChange={setPage} channelConfigs={configs}
        search={search} onSearchChange={setSearch} />
      <ConfigDrawer
        open={configOpen}
        onOpenChange={setConfigOpen}
        configs={configs}
        onSave={handleSaveConfig}
        onAddCustom={handleAddCustom}
        onRemoveCustom={handleRemoveCustom}
        isSaving={isSaving}
      />
    </Page>
  );
}
