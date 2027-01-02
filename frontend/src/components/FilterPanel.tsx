import { Children, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Filtros em uma linha, direto sobre o fundo. No celular os menos usados ficam recolhidos. */
export function FilterPanel({ children, activeCount = 0, onClear }: { children: ReactNode; activeCount?: number; onClear?: () => void }) {
  const [open, setOpen] = useState(false);
  const count = Children.toArray(children).length;
  return (
    <section aria-label="Filtros" className={cn("flex flex-wrap items-center gap-2", !open && "max-sm:[&>[data-filter]:nth-child(n+3)]:hidden")}>
      {children}
      {count > 2 && <Button variant="ghost" size="sm" className="sm:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Menos filtros" : "Mais filtros"}</Button>}
      {activeCount > 0 && onClear && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onClear}>Limpar</Button>}
    </section>
  );
}

/** Nome e valor do filtro no mesmo controle. O fio fica em volta dos dois. */
export function FilterField({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div data-filter className={cn("flex h-8 min-w-0 max-w-72 items-center rounded-lg border border-input bg-card pl-2.5 text-sm transition-colors hover:border-ring/60 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
      "[&>:last-child]:h-full [&>:last-child]:w-auto [&>:last-child]:min-w-0 [&>:last-child]:max-w-44 [&>:last-child]:border-0 [&>:last-child]:bg-transparent [&>:last-child]:pl-1.5 [&>:last-child]:shadow-none [&>:last-child]:ring-0 [&>button:last-child]:font-medium dark:[&>:last-child]:bg-transparent", className)}>
      <span className="shrink-0 text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <FilterField label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
      </Select>
    </FilterField>
  );
}
