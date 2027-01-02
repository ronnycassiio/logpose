/** Pares de nome e valor, um por linha. */
export function DetailList({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <dl className="px-4 pb-3 text-sm">
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline justify-between gap-4 border-t border-border/60 py-2.5 first:border-t-0">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="text-right font-medium tabular-nums">{item.value}{item.note && <span className="block text-xs font-normal text-muted-foreground">{item.note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
