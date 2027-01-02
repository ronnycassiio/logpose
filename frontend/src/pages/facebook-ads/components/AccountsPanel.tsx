import { useState, type ReactNode } from "react";
import { RiDeleteBinLine, RiKey2Line, RiRefreshLine } from "@remixicon/react";
import { DataTable, TwoLines, type Column } from "@/components/DataTable";
import { Panel, PanelSearch } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import type { FacebookAccountAPI } from "@/services/integrations";

interface AccountsPanelProps {
  accounts: FacebookAccountAPI[];
  isLoading: boolean;
  profileNames: Record<string, string>;
  onDelete: (account: FacebookAccountAPI) => void;
  onSync: (account: FacebookAccountAPI) => void;
  onUpdateToken: (account: FacebookAccountAPI) => void;
}

const PAGE_SIZE = 20;

function IconButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={onClick}
      className={danger ? "text-muted-foreground hover:text-destructive" : "text-muted-foreground hover:text-foreground"}>
      {children}
    </Button>
  );
}

export function AccountsPanel({ accounts, isLoading, profileNames, onDelete, onSync, onUpdateToken }: AccountsPanelProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = search.trim().toLowerCase();
  const found = accounts.filter((account) => `${account.label} ${account.account_id}`.toLowerCase().includes(term));
  const current = Math.min(page, Math.max(1, Math.ceil(found.length / PAGE_SIZE)));

  const columns: Column<FacebookAccountAPI>[] = [
    {
      label: "Conta",
      cell: (account) => <TwoLines main={account.label} sub={<span className="tabular-nums">{account.account_id.replace("act_", "")}</span>} />,
    },
    {
      label: "Conectada por",
      cell: (account) => account.meta_profile_id
        ? profileNames[account.meta_profile_id] ?? "Perfil do Facebook"
        : <span className="text-muted-foreground">{account.business_id ? `Token do BM ${account.business_id}` : "Token"}</span>,
    },
    {
      label: "Status",
      cell: (account) => account.token_valid !== false
        ? <span className="text-[var(--color-success)]">Conectada</span>
        : <span className="text-destructive">{account.meta_profile_id ? "Reconecte o perfil" : "Token expirado"}</span>,
    },
    {
      label: "Adicionada em", wide: true,
      cell: (account) => <span className="tabular-nums text-muted-foreground">
        {account.created_at ? new Date(account.created_at).toLocaleDateString("pt-BR") : "—"}
      </span>,
    },
    {
      label: "Ações", align: "right",
      cell: (account) => (
        <div className="flex justify-end gap-1">
          {account.token_valid === false && !account.meta_profile_id && (
            <IconButton label="Atualizar token" onClick={() => onUpdateToken(account)}><RiKey2Line className="size-4" /></IconButton>
          )}
          {account.business_id && (
            <IconButton label="Buscar contas novas deste BM" onClick={() => onSync(account)}><RiRefreshLine className="size-4" /></IconButton>
          )}
          <IconButton danger label={`Remover ${account.label}`} onClick={() => onDelete(account)}><RiDeleteBinLine className="size-4" /></IconButton>
        </div>
      ),
    },
  ];

  return (
    <Panel
      title="Contas integradas" meta={accounts.length ? String(accounts.length) : undefined}
      actions={accounts.length > 5 && (
        <PanelSearch value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Buscar por nome ou ID" />
      )}
    >
      <DataTable
        rows={found.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)} columns={columns} rowKey={(account) => account.id}
        loading={isLoading} total={found.length} page={current} onPageChange={setPage} unit="contas"
        empty={term ? "Nenhuma conta com esse nome ou ID" : "Nenhuma conta integrada. Use Escolher contas no perfil acima"}
      />
    </Panel>
  );
}
