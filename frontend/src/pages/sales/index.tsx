import { FilterField, FilterPanel, FilterSelect } from "@/components/FilterPanel";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { Page, PageHeader } from "@/components/PageHeader";
import { Panel, RankedList } from "@/components/Panel";
import { ProductSelect } from "@/components/ProductSelect";
import { RefreshButton } from "@/components/RefreshButton";
import { defaultSalesFilters, useSales, type SalesFilters } from "@/hooks/use-sales";
import { fmtFull, fmtNumber } from "@/utils/format";
import { campaignName } from "@/utils/origin";
import { platformNames } from "@/utils/platforms";
import { SalesChart } from "./components/SalesChart";
import { SalesKpis } from "./components/SalesKpis";
import { SalesTable } from "./components/SalesTable";

const statuses = [
  { value: "approved", label: "Aprovadas" }, { value: "pending", label: "Pendentes" },
  { value: "refunded", label: "Reembolsadas" }, { value: "chargeback", label: "Chargebacks" },
];

export default function SalesPage() {
  const { sales, summary, filterOptions, total, page, setPage, loading, filters, updateFilters, reload } = useSales();
  const set = (change: Partial<SalesFilters>) => updateFilters({ ...filters, ...change });
  const activeCount = [filters.platform, filters.accountSlug, filters.productId, filters.campaign].filter((value) => value !== "all").length;
  const counts: Record<string, number> = {
    approved: summary?.approved ?? 0, pending: summary?.pending ?? 0, refunded: summary?.refunded ?? 0, chargeback: summary?.chargebacks ?? 0,
  };

  return (
    <Page>
      <PageHeader title="Vendas"><RefreshButton onRefresh={reload} label="Atualizar" showLabel /></PageHeader>

      <FilterPanel activeCount={activeCount} onClear={() => updateFilters({ ...defaultSalesFilters, status: filters.status, search: filters.search, dateRange: filters.dateRange })}>
        <FilterField label="Período"><DateRangeFilter value={filters.dateRange} onChange={(dateRange) => set({ dateRange })} /></FilterField>
        <FilterSelect label="Plataforma" value={filters.platform} onChange={(platform) => set({ platform })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.platforms ?? [])]} />
        <FilterSelect label="Loja" value={filters.accountSlug} onChange={(accountSlug) => set({ accountSlug })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.accounts ?? []).map((row) => ({ value: row.slug, label: `${row.name} (${platformNames[row.platform] ?? row.platform})` }))]} />
        <FilterField label="Produto"><ProductSelect value={filters.productId} onValueChange={(productId) => set({ productId })} products={filterOptions.products} upsells={filterOptions.upsells} /></FilterField>
        <FilterSelect label="Campanha" value={filters.campaign} onChange={(campaign) => set({ campaign })}
          options={[{ value: "all", label: "Todas" }, ...filterOptions.campaigns.map((value) => ({ value, label: campaignName(value) ?? value }))]} />
      </FilterPanel>

      <SalesKpis summary={summary} loading={loading} />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,2.2fr)_minmax(17rem,1fr)]">
        <SalesChart summary={summary} />
        <Panel title="Situação dos pedidos">
          <RankedList empty="Nenhum pedido neste período" items={statuses.map((status) => ({
            key: status.value, label: status.label, value: fmtNumber(counts[status.value]), weight: counts[status.value],
            detail: fmtFull(summary?.amounts?.[status.value] ?? 0), selected: filters.status === status.value,
            onSelect: () => set({ status: filters.status === status.value ? "all" : status.value }),
          }))} />
        </Panel>
      </div>

      <SalesTable data={sales} loading={loading} total={total} page={page} onPageChange={setPage} onSaleDeleted={reload}
        title={statuses.find((status) => status.value === filters.status)?.label ?? "Todos os pedidos"}
        search={filters.search} onSearchChange={(search) => set({ search })} />
    </Page>
  );
}
