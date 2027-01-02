import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RiSearch2Line, RiFilterLine } from "@remixicon/react";
import { DateRangeFilter, type DateRangeState } from "@/components/DateRangeFilter";
import { cn } from "@/lib/utils";

interface RefundsHeaderProps {
  search: string;
  onSearchChange: (v: string) => void;
  onToggleFilters: () => void;
  filtersOpen: boolean;
  dateRange: DateRangeState;
  onDateRangeChange: (v: DateRangeState) => void;
}

export function RefundsHeader({
  search, onSearchChange, onToggleFilters, filtersOpen,
  dateRange, onDateRangeChange,
}: RefundsHeaderProps) {
  return (
    <PageHeader title="Reembolsos" description="Registre o motivo para descobrir o que mais gera devolução">
      <DateRangeFilter value={dateRange} onChange={onDateRangeChange} />
      <div className="relative">
        <RiSearch2Line className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
        <Input
          placeholder="Buscar..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 w-full sm:w-[200px] h-9 text-sm"
        />
      </div>
      <Button
        variant={filtersOpen ? "default" : "outline"}
        onClick={onToggleFilters}
        className={cn("gap-1.5 h-9", filtersOpen && "shadow-sm")}
      >
        <RiFilterLine className="size-4" />
        Filtros
      </Button>
    </PageHeader>
  );
}
