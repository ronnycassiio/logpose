import { DataTable, TwoLines, type Column } from "@/components/DataTable";
import { Panel, PanelSearch } from "@/components/Panel";
import type { ChannelConfig, RecoveryRow } from "@/services/recovery";
import { fmtFull, fmtNumber } from "@/utils/format";
import { dateTime } from "@/utils/origin";
import { channelNames, typeLabels } from "../labels";

interface RecoveryTableProps {
  data: RecoveryRow[];
  isLoading: boolean;
  total: number;
  page: number;
  search: string;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  channelConfigs?: ChannelConfig[];
}

export function RecoveryTable({ data, isLoading, total, page, search, onSearchChange, onPageChange, channelConfigs = [] }: RecoveryTableProps) {
  const channels = { ...channelNames, ...Object.fromEntries(channelConfigs.filter((row) => row.label).map((row) => [row.channel, row.label!])) };
  const columns: Column<RecoveryRow>[] = [
    { label: "Data", cell: (row) => <span className="tabular-nums text-muted-foreground">{dateTime(row.date)}</span> },
    { label: "Cliente", cell: (row) => row.customerName && row.customerName !== "—" ? <TwoLines main={row.customerName} sub={row.customerEmail} /> : <TwoLines main={row.customerEmail} /> },
    { label: "Produto", wide: true, cell: (row) => <span className="block max-w-56 truncate">{row.product || "—"}</span> },
    { label: "Motivo", cell: (row) => typeLabels[row.type] || row.type },
    { label: "Situação", cell: (row) => row.recovered
      ? <TwoLines main={<span className="font-normal text-[var(--color-success)]">Recuperada</span>} sub={row.channel ? `por ${channels[row.channel] || row.channel}` : undefined} />
      : <span className="text-muted-foreground">Em aberto</span> },
    { label: "Valor", align: "right", cell: (row) => <span className="font-medium tabular-nums">{fmtFull(row.amount)}</span> },
  ];
  return <Panel title="Oportunidades" meta={fmtNumber(total)} actions={<PanelSearch value={search} onChange={onSearchChange} placeholder="Buscar por nome ou e-mail" />}>
    <DataTable rows={data} columns={columns} rowKey={(row) => row.id} loading={isLoading} total={total} page={page} onPageChange={onPageChange}
      unit="oportunidades" empty="Nenhuma oportunidade com esses filtros" />
  </Panel>;
}
