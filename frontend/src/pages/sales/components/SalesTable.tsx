import { useState } from "react";
import { RiDeleteBinLine, RiLink } from "@remixicon/react";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { DataTable, TwoLines, type Column } from "@/components/DataTable";
import { Panel, PanelSearch } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { deleteSale } from "@/services/sales";
import type { SaleAPI } from "@/types/sale";
import { fmtFull, fmtNumber } from "@/utils/format";
import { campaignName, dateTime, originName } from "@/utils/origin";
import { platformNames } from "@/utils/platforms";
import { UtmDetailModal } from "./UtmDetailModal";

const statusConfig: Record<string, { label: string; className: string }> = {
  approved: { label: "Aprovada", className: "text-[var(--color-success)]" },
  refunded: { label: "Reembolsada", className: "text-muted-foreground" },
  chargeback: { label: "Chargeback", className: "text-destructive" },
  pending: { label: "Pendente", className: "text-muted-foreground" },
  trial: { label: "Teste", className: "text-muted-foreground" },
};

/** Ponto verde: a venda chegou com UTM. Anel vazio: não dá para saber de qual anúncio veio. */
function Origin({ sale }: { sale: SaleAPI }) {
  const origin = originName(sale.utm_source, sale.src);
  return <div className="flex items-start gap-2.5">
    <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${origin ? "bg-[var(--color-success)]" : "border border-muted-foreground"}`} />
    {origin ? <TwoLines main={origin} sub={campaignName(sale.utm_campaign)} /> : <span className="leading-5 text-muted-foreground">Sem UTM</span>}
  </div>;
}

interface SalesTableProps {
  title: string;
  data: SaleAPI[];
  loading: boolean;
  total: number;
  page: number;
  search: string;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onSaleDeleted?: () => void;
}

export function SalesTable({ title, data, loading, total, page, search, onSearchChange, onPageChange, onSaleDeleted }: SalesTableProps) {
  const [selectedSale, setSelectedSale] = useState<SaleAPI | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SaleAPI | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteSale(deleteTarget.id);
      toast.success("Venda apagada");
      setDeleteTarget(null);
      onSaleDeleted?.();
    } catch {
      toast.error("Não foi possível apagar a venda");
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column<SaleAPI>[] = [
    { label: "Data", cell: (sale) => <span className="tabular-nums text-muted-foreground">{dateTime(sale.created_at)}</span> },
    { label: "Produto", cell: (sale) => <TwoLines main={sale.product_name} sub={platformNames[sale.platform] ?? sale.platform} /> },
    { label: "Origem", cell: (sale) => <Origin sale={sale} /> },
    { label: "Cliente", wide: true, cell: (sale) => <span className="block max-w-56 truncate text-muted-foreground">{sale.customer_email || "—"}</span> },
    { label: "Situação", cell: (sale) => {
      const status = statusConfig[sale.status] ?? { label: sale.status, className: "" };
      return <span className={status.className}>{status.label}</span>;
    } },
    { label: "Valor", align: "right", cell: (sale) => <span className="font-medium tabular-nums">{fmtFull(sale.amount)}</span> },
    { label: "Ações", align: "right", className: "w-24", cell: (sale) => <div className="-mr-2 flex justify-end">
      <Button variant="ghost" size="icon-sm" onClick={() => setSelectedSale(sale)} title="Ver UTMs" aria-label="Ver UTMs"><RiLink className="text-muted-foreground" /></Button>
      <Button variant="ghost" size="icon-sm" onClick={() => setDeleteTarget(sale)} title="Apagar venda" aria-label="Apagar venda"><RiDeleteBinLine className="text-muted-foreground" /></Button>
    </div> },
  ];

  return <>
    <Panel title={title} meta={fmtNumber(total)} actions={<PanelSearch value={search} onChange={onSearchChange} placeholder="Buscar por e-mail" />}>
      <DataTable rows={data} columns={columns} rowKey={(sale) => sale.id} loading={loading} total={total} page={page} onPageChange={onPageChange}
        unit="pedidos" empty="Nenhum pedido com esses filtros" />
    </Panel>
    <UtmDetailModal sale={selectedSale} onClose={() => setSelectedSale(null)} />
    <ConfirmDeleteModal open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} onConfirm={handleDelete} isLoading={isDeleting}
      title="Apagar venda" confirmLabel="Apagar" description="A venda e o cliente associado, se ele não tiver outras compras, serão removidos. Esta ação não pode ser desfeita." />
  </>;
}
