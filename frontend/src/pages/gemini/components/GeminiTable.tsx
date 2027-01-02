import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RiEyeOffLine, RiDeleteBinLine } from "@remixicon/react";
import type { GeminiAccountAPI } from "@/services/integrations";

interface GeminiTableProps {
  accounts: GeminiAccountAPI[];
  isLoading: boolean;
  onDelete: (account: GeminiAccountAPI) => void;
}

function TableSkeleton() {
  return (
    <Card className="premium-table">
      <CardContent className="p-0">
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function GeminiTable({ accounts, isLoading, onDelete }: GeminiTableProps) {
  if (isLoading) return <TableSkeleton />;

  if (accounts.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-2">
          <p className="text-sm text-muted-foreground">
            Nenhuma chave Gemini conectada.
          </p>
          <p className="text-xs text-muted-foreground/70">
            Acesse o Google AI Studio para gerar sua API Key.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="premium-table">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>API Key</TableHead>
                <TableHead>Modelo</TableHead>
                <TableHead>Adicionada em</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((account) => (
                <TableRow key={account.id}>
                  <TableCell className="font-medium">{account.name}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <RiEyeOffLine className="size-3.5" />
                      <code className="font-mono bg-muted/50 px-1.5 py-0.5 rounded text-xs">
                        ••••••{account.key_suffix}
                      </code>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">{account.model}</span>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {account.created_at
                      ? new Date(account.created_at).toLocaleDateString("pt-BR")
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <span className="text-[var(--color-success)]">Conectada</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => onDelete(account)}
                    >
                      <RiDeleteBinLine className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
