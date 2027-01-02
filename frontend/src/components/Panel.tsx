import type { ReactNode } from "react";
import { RiSearchLine } from "@remixicon/react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Bloco de conteúdo com título à esquerda e ações à direita. */
export function Panel({ title, meta, actions, children, className }: { title: string; meta?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card text-card-foreground", className)}>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2">
        <h2 className="text-sm font-semibold">{title}{meta && <span className="ml-2 font-normal text-muted-foreground tabular-nums">{meta}</span>}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function PanelSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:w-60">
      <RiSearchLine aria-hidden className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className="h-8 pl-8 text-sm" />
    </div>
  );
}

export interface RankedItem {
  key: string;
  label: string;
  value: string;
  detail?: string;
  /** Peso usado para desenhar a barra. */
  weight: number;
  onSelect?: () => void;
  selected?: boolean;
}

/** Lista ordenada com barra fina: mostra de onde vem a maior parte do total. */
export function RankedList({ items, empty }: { items: RankedItem[]; empty: string }) {
  const max = Math.max(...items.map((item) => item.weight), 0);
  if (!items.length || !max) return <p className="px-4 pb-5 pt-1 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col gap-1 px-2 pb-3">
      {items.map((item) => {
        const body = <>
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{item.label}</span>
            <span className="shrink-0 font-medium tabular-nums">{item.value}</span>
          </span>
          <span className="mt-1.5 flex items-center gap-3">
            <span aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${item.weight / max * 100}%` }} />
            </span>
            {item.detail && <span className="w-24 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{item.detail}</span>}
          </span>
        </>;
        return <li key={item.key}>
          {item.onSelect
            ? <button type="button" aria-pressed={item.selected} onClick={item.onSelect} className="w-full rounded-md px-2 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent/70">{body}</button>
            : <div className="px-2 py-2">{body}</div>}
        </li>;
      })}
    </ul>
  );
}
