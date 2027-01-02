import { Children, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Filtros sempre à vista, com rótulo em cima, como no dashboard. No celular os menos usados ficam recolhidos. */
export function FilterPanel({ children, activeCount = 0, onClear }: { children: ReactNode; activeCount?: number; onClear?: () => void }) {
  const [open, setOpen] = useState(false);
  const count = Children.toArray(children).length;
  return (
    <section aria-label="Filtros" className="rounded-lg bg-card px-4 py-3 text-card-foreground">
      <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr", !open && "max-sm:[&>*:nth-child(n+3)]:hidden")}>
        {children}
      </div>
      {(count > 2 || (activeCount > 0 && onClear)) && (
        <div className={cn("mt-2 flex items-center gap-2", !activeCount && "sm:hidden")}>
          {count > 2 && <Button variant="ghost" size="sm" className="-ml-2 sm:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Menos filtros" : "Mais filtros"}</Button>}
          {activeCount > 0 && onClear && <Button variant="ghost" size="sm" className="sm:-ml-2" onClick={onClear}>Limpar {activeCount === 1 ? "1 filtro" : `${activeCount} filtros`}</Button>}
        </div>
      )}
    </section>
  );
}

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><span className="mb-1 block truncate text-xs font-medium text-muted-foreground">{label}</span>{children}</div>;
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <FilterField label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="h-9 w-full"><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
      </Select>
    </FilterField>
  );
}
