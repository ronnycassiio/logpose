import { fmtFull } from "@/utils/format";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import type { RecoveryRow, ChannelConfig } from "@/services/recovery";
import { PaginationBar } from "@/components/PaginationBar";

const typeLabels: Record<string, string> = {
  abandoned_cart: "Carrinho abandonado",
  declined_card: "Cartão recusado",
  unpaid_pix: "Pix não pago",
  trial: "Trial",
  unidentified: "Não identificado",
};

const STATIC_CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  email: "E-mail",
  sms: "SMS",
  back_redirect: "BackRedirect",
  other: "Outro",
};

function buildChannelLabelMap(configs: ChannelConfig[]): Record<string, string> {
  const map = { ...STATIC_CHANNEL_LABELS };
  configs.forEach((c) => {
    if (c.label) map[c.channel] = c.label;
  });
  return map;
}

interface RecoveryTableProps {
  data: RecoveryRow[];
  isLoading: boolean;
  total: number;
  page: number;
  onPageChange: (page: number) => void;
  channelConfigs?: ChannelConfig[];
}

function TableSkeleton() {
  return (
    <Card className="border-border/40 premium-table">
      <CardContent className="p-0">
        <div className="p-4 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function RecoveryTable({ data, isLoading, total, page, onPageChange, channelConfigs = [] }: RecoveryTableProps) {
  const channelLabels = buildChannelLabelMap(channelConfigs);
  if (isLoading) return <TableSkeleton />;

  if (data.length === 0) {
    return (
      <Card className="border-border/40 border-dashed">
        <CardContent className="flex items-center justify-center py-16">
          <p className="text-sm text-muted-foreground">
            Nenhuma recuperação encontrada para os filtros selecionados.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/40 premium-table">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Produto</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Canal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="tabular-nums whitespace-nowrap text-muted-foreground">
                    {row.date
                      ? new Date(row.date).toLocaleString("pt-BR", {
                          day: "2-digit", month: "2-digit",
                          hour: "2-digit", minute: "2-digit",
                        })
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{row.customerName}</div>
                    <div className="text-muted-foreground">{row.customerEmail}</div>
                  </TableCell>
                  <TableCell className="max-w-[160px] truncate">{row.product}</TableCell>
                  <TableCell>
                    {typeLabels[row.type] || row.type}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {fmtFull(row.amount)}
                  </TableCell>
                  <TableCell>
                    {row.recovered
                      ? <span className="font-medium text-[var(--color-success)]">Recuperada</span>
                      : <span className="text-muted-foreground">Em aberto</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {channelLabels[row.channel] || row.channel || "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

          <PaginationBar
            total={total}
            page={page}
            onPageChange={onPageChange}
            label="recuperações"
          />
      </CardContent>
    </Card>
  );
}
