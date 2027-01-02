import { useState } from "react";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { FilterField, FilterPanel, FilterSelect } from "@/components/FilterPanel";
import { Page, PageHeader } from "@/components/PageHeader";
import { Panel, RankedList } from "@/components/Panel";
import { ProductSelect } from "@/components/ProductSelect";
import { defaultRefundsFilters, useRefunds, type RefundsFilters } from "@/hooks/useRefunds";
import { reasonLabels, type RefundItem } from "@/services/refunds";
import { fmtNumber } from "@/utils/format";
import { platformNames } from "@/utils/platforms";
import { ReasonModal } from "./components/ReasonModal";
import { RefundsKpis } from "./components/RefundsKpis";
import { RefundsTable } from "./components/RefundsTable";

export default function RefundsPage() {
  const { refunds, total, summary, reasonStats, filterOptions, page, setPage, loading, filters, updateFilters, reload } = useRefunds();
  const [selectedItem, setSelectedItem] = useState<RefundItem | null>(null);
  const set = (change: Partial<RefundsFilters>) => updateFilters({ ...filters, ...change });
  const activeCount = [filters.status, filters.platform, filters.accountSlug, filters.productId, filters.hasReason].filter((value) => value !== "all").length;
  const reasonsTotal = reasonStats.reduce((sum, row) => sum + row.count, 0);

  return (
    <Page>
      <PageHeader title="Reembolsos" />
      <FilterPanel activeCount={activeCount} onClear={() => updateFilters({ ...defaultRefundsFilters, search: filters.search, dateRange: filters.dateRange })}>
        <FilterField label="Período"><DateRangeFilter value={filters.dateRange} onChange={(dateRange) => set({ dateRange })} /></FilterField>
        <FilterSelect label="Tipo" value={filters.status} onChange={(status) => set({ status })}
          options={[{ value: "all", label: "Todos" }, { value: "refunded", label: "Reembolso" }, { value: "chargeback", label: "Chargeback" }]} />
        <FilterSelect label="Plataforma" value={filters.platform} onChange={(platform) => set({ platform })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.platforms ?? [])]} />
        <FilterSelect label="Loja" value={filters.accountSlug} onChange={(accountSlug) => set({ accountSlug })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.accounts ?? []).map((row) => ({ value: row.slug, label: `${row.name} (${platformNames[row.platform] ?? row.platform})` }))]} />
        <FilterField label="Produto"><ProductSelect value={filters.productId} onValueChange={(productId) => set({ productId })} products={filterOptions.products} upsells={filterOptions.upsells} /></FilterField>
        <FilterSelect label="Motivo" value={filters.hasReason} onChange={(hasReason) => set({ hasReason })}
          options={[{ value: "all", label: "Todos" }, { value: "yes", label: "Registrado" }, { value: "no", label: "Sem motivo" }]} />
      </FilterPanel>
      <RefundsKpis summary={summary ?? undefined} loading={loading} />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,2.6fr)_minmax(16rem,1fr)]">
        <RefundsTable data={refunds} loading={loading} total={total} page={page} onPageChange={setPage} onAddReason={setSelectedItem}
          search={filters.search} onSearchChange={(search) => set({ search })} />
        <Panel title="Principais motivos">
          <RankedList empty="Registre o motivo de cada devolução para ver o que mais pesa" items={reasonStats.map((row) => ({
            key: row.code, label: reasonLabels[row.code] || row.code, value: fmtNumber(row.count), weight: row.count, detail: `${Math.round(row.count / reasonsTotal * 100)}%`,
          }))} />
        </Panel>
      </div>
      <ReasonModal item={selectedItem} onClose={() => setSelectedItem(null)} onSaved={reload} />
    </Page>
  );
}
