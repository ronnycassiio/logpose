import { useState } from "react";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { FilterField, FilterPanel, FilterSelect } from "@/components/FilterPanel";
import { Page, PageHeader } from "@/components/PageHeader";
import { ProductSelect } from "@/components/ProductSelect";
import { Input } from "@/components/ui/input";
import { defaultCustomersFilters, useCustomers, type CustomersFilters } from "@/hooks/use-customers";
import type { CustomerAPI } from "@/types/customer";
import { campaignName } from "@/utils/origin";
import { platformNames } from "@/utils/platforms";
import { CustomerDetailModal } from "./components/CustomerDetailModal";
import { CustomersKpis } from "./components/CustomersKpis";
import { CustomersTable } from "./components/CustomersTable";

export default function CustomersPage() {
  const { customers, summary, filterOptions, total, page, setPage, loading, filters, updateFilters } = useCustomers();
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerAPI | null>(null);
  const set = (change: Partial<CustomersFilters>) => updateFilters({ ...filters, ...change });
  const activeCount = [filters.platform, filters.accountSlug, filters.productId, filters.campaign].filter((value) => value !== "all").length + (filters.src ? 1 : 0);

  return (
    <Page>
      <PageHeader title="Clientes" />
      <FilterPanel activeCount={activeCount} onClear={() => updateFilters({ ...defaultCustomersFilters, search: filters.search, dateRange: filters.dateRange })}>
        <FilterField label="Primeira compra"><DateRangeFilter value={filters.dateRange} onChange={(dateRange) => set({ dateRange })} /></FilterField>
        <FilterSelect label="Plataforma" value={filters.platform} onChange={(platform) => set({ platform })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.platforms ?? [])]} />
        <FilterSelect label="Loja" value={filters.accountSlug} onChange={(accountSlug) => set({ accountSlug })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.accounts ?? []).map((row) => ({ value: row.slug, label: `${row.name} (${platformNames[row.platform] ?? row.platform})` }))]} />
        <FilterField label="Produto"><ProductSelect value={filters.productId} onValueChange={(productId) => set({ productId })} products={filterOptions.products} upsells={filterOptions.upsells} /></FilterField>
        <FilterSelect label="Campanha" value={filters.campaign} onChange={(campaign) => set({ campaign })}
          options={[{ value: "all", label: "Todas" }, ...(filterOptions.campaigns ?? []).map((value) => ({ value, label: campaignName(value) ?? value }))]} />
        <FilterField label="SRC"><Input aria-label="SRC" value={filters.src} onChange={(event) => set({ src: event.target.value })} className="h-8 text-sm" /></FilterField>
      </FilterPanel>
      <CustomersKpis summary={summary} loading={loading} />
      <CustomersTable data={customers} loading={loading} total={total} page={page} onPageChange={setPage} onViewCustomer={setSelectedCustomer}
        search={filters.search} onSearchChange={(search) => set({ search })} />
      <CustomerDetailModal customer={selectedCustomer} onClose={() => setSelectedCustomer(null)} />
    </Page>
  );
}
