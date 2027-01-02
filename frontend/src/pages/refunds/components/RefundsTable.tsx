import { DataTable, TwoLines, type Column } from "@/components/DataTable";
import { Panel, PanelSearch } from "@/components/Panel";
import { reasonLabels, type RefundItem } from "@/services/refunds";
import { fmtFull, fmtNumber } from "@/utils/format";
import { dateTime } from "@/utils/origin";
import { platformNames } from "@/utils/platforms";

interface RefundsTableProps {
  data: RefundItem[];
  loading: boolean;
  total: number;
  page: number;
  search: string;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onAddReason: (item: RefundItem) => void;
}

export function RefundsTable({ data, loading, total, page, search, onSearchChange, onPageChange, onAddReason }: RefundsTableProps) {
  const columns: Column<RefundItem>[] = [
    { label: "Data", cell: (row) => <span className="tabular-nums text-muted-foreground">{dateTime(row.created_at)}</span> },
    { label: "Produto", cell: (row) => <TwoLines main={row.product_name} sub={platformNames[row.platform] ?? row.platform} /> },
    { label: "Cliente", wide: true, cell: (row) => <span className="block max-w-48 truncate text-muted-foreground">{row.customer_email || "—"}</span> },
    { label: "Motivo", cell: (row) => <button type="button" onClick={() => onAddReason(row)} title={row.reason_text ?? undefined}
      className="block max-w-52 truncate rounded text-left underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
      {row.reason_code ? reasonLabels[row.reason_code] || row.reason_code : <span className="text-primary">Registrar motivo</span>}</button> },
    { label: "Valor", align: "right", cell: (row) => <TwoLines main={<span className="tabular-nums">{fmtFull(row.amount)}</span>} sub={row.status === "chargeback" ? <span className="text-destructive">Chargeback</span> : "Reembolso"} /> },
  ];
  return <Panel title="Pedidos devolvidos" meta={fmtNumber(total)} actions={<PanelSearch value={search} onChange={onSearchChange} placeholder="Buscar por e-mail" />}>
    <DataTable rows={data} columns={columns} rowKey={(row) => row.id} loading={loading} total={total} page={page} onPageChange={onPageChange}
      unit="devoluções" empty="Nenhuma devolução com esses filtros" />
  </Panel>;
}
