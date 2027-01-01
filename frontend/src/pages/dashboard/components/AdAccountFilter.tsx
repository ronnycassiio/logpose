import { useState } from "react";
import { RiArrowDownSLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { FacebookAccountAPI } from "@/services/integrations";

interface Props {
  accounts: FacebookAccountAPI[];
  selected: number[] | null;
  onApply: (accounts: number[] | null) => void;
  loading: boolean;
  error: boolean;
}

export function AdAccountFilter({ accounts, selected, onApply, loading, error }: Props) {
  const selectable = accounts.filter(account => account.token_valid !== false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number[] | null>(null);
  const checkedIds = draft ?? selectable.map(account => account.id);
  const display = loading ? "Carregando…" : selected === null ? "Todas as contas"
    : selected.length === 0 ? "Nenhuma conta"
    : selected.length === 1 ? accounts.find(account => account.id === selected[0])?.label ?? "1 conta"
    : `${selected.length} contas`;

  return (
    <div className="grid min-w-0 gap-1">
      <Label htmlFor="dashboard-ad-accounts" className="text-xs text-muted-foreground">Contas de anúncios</Label>
      <Popover open={open} onOpenChange={next => {
        if (next) setDraft(selected);
        setOpen(next);
      }}>
        <PopoverTrigger asChild>
          <Button id="dashboard-ad-accounts" variant="outline" className="h-9 w-full min-w-0 justify-between gap-1 px-2.5 text-[12px] font-normal">
            <span className="min-w-0 truncate">{display}</span>
            <RiArrowDownSLine aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid w-72 max-w-[calc(100vw-2rem)] gap-3 p-3">
          <p className="text-xs text-muted-foreground">Uma seleção inclui somente pedidos com ID de campanha atribuído a essas contas.</p>
          {error ? <p className="text-sm">Falha ao consultar as contas conectadas.</p> :
            accounts.length === 0 ? <p className="text-sm">{loading ? "Consultando contas…" : "Nenhuma conta conectada em Facebook Ads."}</p> :
            <div className="grid max-h-56 gap-1 overflow-auto">
              {accounts.map(account => <label key={account.id} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent">
                <input type="checkbox" className="size-4 shrink-0 accent-primary"
                  checked={checkedIds.includes(account.id)} disabled={account.token_valid === false}
                  onChange={event => setDraft(event.target.checked ? [...checkedIds, account.id] : checkedIds.filter(id => id !== account.id))} />
                <span className="break-words">{account.label}{account.token_valid === false ? " (acesso pendente)" : ""}</span>
              </label>)}
            </div>}
          <div className="flex flex-wrap items-center justify-between gap-1 border-t pt-2">
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Todas</Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft([])}>Limpar</Button>
            <Button size="sm" disabled={loading} onClick={() => {
              onApply(draft === null ? null : [...draft].sort((a, b) => a - b));
              setOpen(false);
            }}>Aplicar</Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
