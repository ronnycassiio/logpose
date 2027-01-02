import { FilterField, FilterPanel, FilterSelect } from "@/components/FilterPanel";
import { Input } from "@/components/ui/input";
import type { SubscriptionFilters as FiltersType } from "@/hooks/use-subscriptions";
import type { StripeProduct } from "@/services/stripe";

interface SubscriptionFiltersProps {
  filters: FiltersType;
  onFiltersChange: (patch: Partial<FiltersType>) => void;
  products: StripeProduct[];
}

export function SubscriptionFilters({ filters, onFiltersChange, products }: SubscriptionFiltersProps) {
  return (
    <FilterPanel>
      <FilterField label="De"><Input aria-label="Data inicial" type="date" value={filters.dateFrom} onChange={(event) => onFiltersChange({ dateFrom: event.target.value })} className="h-8 text-sm" /></FilterField>
      <FilterField label="Até"><Input aria-label="Data final" type="date" value={filters.dateTo} onChange={(event) => onFiltersChange({ dateTo: event.target.value })} className="h-8 text-sm" /></FilterField>
      <FilterSelect label="Produto" value={filters.productId || "all"} onChange={(value) => onFiltersChange({ productId: value === "all" ? "" : value })}
        options={[{ value: "all", label: "Todos" }, ...products.map((product) => ({ value: product.id, label: product.name }))]} />
    </FilterPanel>
  );
}
