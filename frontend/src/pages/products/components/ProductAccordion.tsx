import { useState } from "react";
import { RiArrowDownSLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import type { ProductView } from "@/types/product";
import { fmtDecimal, fmtFull, fmtNumber } from "@/utils/format";
import { platformNames } from "@/utils/platforms";
import { CheckoutIdentifierCell, ProductAvatar } from "./ProductCells";
import { ProductTable } from "./ProductTable";

type ItemKind = "checkout" | "orderBump" | "upsell";

interface ProductAccordionProps {
  product: ProductView;
  onAddItem: (productId: number) => void;
  onEditProduct: (product: ProductView) => void;
  onDeleteProduct: (productId: number) => void;
  onEditItem: (item: { productId: number; itemId: number; type: ItemKind }) => void;
}

const sum = (rows: { revenue: number }[]) => rows.reduce((total, row) => total + row.revenue, 0);
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function ProductAccordion({ product, onAddItem, onEditProduct, onDeleteProduct, onEditItem }: ProductAccordionProps) {
  const [open, setOpen] = useState(false);
  const sales = product.checkouts.reduce((total, row) => total + row.sales, 0);
  const revenue = sum(product.checkouts) + sum(product.orderBumps) + sum(product.upsells);
  const platforms = [...new Set(product.checkouts.map((row) => platformNames[row.platform] ?? row.platform))].join(", ");
  const edit = (type: ItemKind) => (itemId: number) => onEditItem({ productId: product.id, itemId, type });

  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <ProductAvatar name={product.name} logoUrl={product.logoUrl} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{product.name}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{platforms ? `${platforms}, ` : ""}{plural(product.checkouts.length, "checkout", "checkouts")}</span>
        </span>
        <span className="w-20 shrink-0 text-right max-sm:hidden"><span className="block text-xs text-muted-foreground">Vendas</span><span className="text-sm font-medium tabular-nums">{fmtNumber(sales)}</span></span>
        <span className="w-32 shrink-0 text-right"><span className="block text-xs text-muted-foreground">Faturamento</span><span className="text-sm font-medium tabular-nums">{fmtFull(revenue)}</span></span>
        <RiArrowDownSLine aria-hidden className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && <div className="border-t border-border/60 pb-2">
        <div className="flex flex-wrap gap-2 px-4 pt-3">
          <Button variant="outline" size="sm" onClick={() => onAddItem(product.id)}>Adicionar item</Button>
          <Button variant="outline" size="sm" onClick={() => onEditProduct(product)}>Editar produto</Button>
          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => onDeleteProduct(product.id)}>Excluir</Button>
        </div>
        {product.checkouts.length === 0 && <p className="px-4 py-4 text-sm text-muted-foreground">Adicione um checkout para acompanhar as vendas deste produto</p>}
        {product.checkouts.length > 0 && <ProductTable title="Checkouts" columns={["Checkout", "Plataforma", "Preço", "Vendas", "Abandonos", "Conversão", "Faturamento"]}
          rowIds={product.checkouts.map((row) => row.id)} onRowEdit={edit("checkout")}
          rows={product.checkouts.map((row) => [
            <CheckoutIdentifierCell url={row.url} checkoutCode={row.checkoutCode} platform={row.platform} name={row.name} />,
            platformNames[row.platform] ?? row.platform, fmtFull(row.price), fmtNumber(row.sales), fmtNumber(row.abandons), `${fmtDecimal(row.conversionRate)}%`, fmtFull(row.revenue),
          ])} />}
        {([["Order bumps", product.orderBumps, "orderBump"], ["Upsells", product.upsells, "upsell"]] as const).map(([title, rows, type]) => rows.length > 0 && (
          <ProductTable key={type} title={title} columns={["Nome", "Preço", "Vendas", "Conversão", "Faturamento"]} rowIds={rows.map((row) => row.id)} onRowEdit={edit(type)}
            rows={rows.map((row) => [row.name, fmtFull(row.price), fmtNumber(row.sales), `${fmtDecimal(row.conversionRate)}%`, fmtFull(row.revenue)])} />
        ))}
      </div>}
    </li>
  );
}
