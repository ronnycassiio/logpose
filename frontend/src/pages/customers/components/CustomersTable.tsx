import { Button } from "@/components/ui/button";
import { DataTable, TwoLines, type Column } from "@/components/DataTable";
import { Panel, PanelSearch } from "@/components/Panel";
import type { CustomerAPI } from "@/types/customer";
import { fmtFull, fmtNumber } from "@/utils/format";

const maskCpf = (cpf: string | null) => cpf && cpf.length >= 2 ? `•••.•••.•••-${cpf.slice(-2)}` : "—";
const date = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("pt-BR") : "—";

interface CustomersTableProps {
  data: CustomerAPI[];
  loading: boolean;
  total: number;
  page: number;
  search: string;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onViewCustomer: (customer: CustomerAPI) => void;
}

export function CustomersTable({ data, loading, total, page, search, onSearchChange, onPageChange, onViewCustomer }: CustomersTableProps) {
  const columns: Column<CustomerAPI>[] = [
    { label: "Cliente", cell: (row) => row.name ? <TwoLines main={row.name} sub={row.email} /> : <TwoLines main={row.email} /> },
    { label: "Telefone", cell: (row) => <span className="tabular-nums">{row.phone || "—"}</span> },
    { label: "CPF", wide: true, cell: (row) => <span className="tabular-nums text-muted-foreground">{maskCpf(row.cpf)}</span> },
    { label: "Primeira compra", cell: (row) => <span className="tabular-nums text-muted-foreground">{date(row.first_purchase_at)}</span> },
    { label: "Última compra", wide: true, cell: (row) => <span className="tabular-nums text-muted-foreground">{date(row.last_purchase_at)}</span> },
    { label: "Pedidos", align: "right", cell: (row) => <span className="tabular-nums">{row.total_orders}</span> },
    { label: "Total comprado", align: "right", cell: (row) => <span className="font-medium tabular-nums">{fmtFull(row.total_spent)}</span> },
    { label: "Ações", align: "right", className: "w-24", cell: (row) => <Button variant="ghost" size="sm" className="-mr-2" onClick={() => onViewCustomer(row)}>Detalhes</Button> },
  ];
  return <Panel title="Clientes" meta={fmtNumber(total)} actions={<PanelSearch value={search} onChange={onSearchChange} placeholder="Buscar por nome, e-mail ou CPF" />}>
    <DataTable rows={data} columns={columns} rowKey={(row) => row.id} loading={loading} total={total} page={page} onPageChange={onPageChange}
      unit="clientes" empty="Nenhum cliente com esses filtros" />
  </Panel>;
}
