import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PanelSearch } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { addProfileAccounts, fetchProfileAccounts, type MetaProfile, type ProfileAdAccount } from "@/hooks/useMetaProfiles";
import { cn } from "@/lib/utils";

interface ChooseAccountsModalProps {
  profile: MetaProfile;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}

const available = (account: ProfileAdAccount) => !account.connected && account.status === 1;
/** Primeiro o que dá para escolher, depois o que já entrou e por fim o que a Meta bloqueou. */
const order = (account: ProfileAdAccount) => available(account) ? 0 : account.connected ? 1 : 2;

export function ChooseAccountsModal({ profile, onClose, onSaved }: ChooseAccountsModalProps) {
  const [accounts, setAccounts] = useState<ProfileAdAccount[]>();
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    fetchProfileAccounts(profile.id)
      .then((result) => { if (active) setAccounts([...result].sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, "pt-BR"))); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível listar as contas."); });
    return () => { active = false; };
  }, [profile.id]);

  const term = search.trim().toLowerCase();
  const visible = (accounts ?? []).filter((account) => `${account.name} ${account.id}`.toLowerCase().includes(term));
  const choices = visible.filter(available).map((account) => account.id);
  const allSelected = choices.length > 0 && choices.every((id) => selected.includes(id));

  const toggle = (id: string) => setSelected((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
  const toggleAll = () => setSelected((previous) => allSelected
    ? previous.filter((id) => !choices.includes(id)) : [...new Set([...previous, ...choices])]);

  const save = async () => {
    setSaving(true);
    try {
      const { added } = await addProfileAccounts(profile.id, selected);
      toast.success(added === 0 ? "Essas contas já estavam integradas" : added === 1 ? "1 conta integrada" : `${added} contas integradas`);
      await onSaved();
      onClose();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Não foi possível integrar as contas.");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="flex max-h-[min(680px,90dvh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[560px]">
        <DialogHeader className="px-5 pb-4 pt-5">
          <DialogTitle>Contas de {profile.name}</DialogTitle>
          <DialogDescription>Marque as contas de anúncio que entram no GPTracking</DialogDescription>
        </DialogHeader>

        {!!accounts?.length && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-3">
            <PanelSearch value={search} onChange={setSearch} placeholder="Buscar por nome ou ID" />
            {choices.length > 0 && (
              <Button variant="ghost" size="sm" disabled={saving} onClick={toggleAll}>
                {allSelected ? "Desmarcar todas" : "Marcar todas"}
              </Button>
            )}
          </div>
        )}

        <div className="min-h-32 flex-1 overflow-y-auto border-y">
          {error ? <p role="alert" className="px-5 py-10 text-center text-sm text-destructive">{error}</p>
            : !accounts ? <div aria-label="Buscando contas" className="space-y-3 p-5">{[1, 2, 3, 4].map((row) => <Skeleton key={row} className="h-10 w-full" />)}</div>
            : !visible.length ? <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              {accounts.length ? "Nenhuma conta com esse nome ou ID" : "Este perfil não tem contas de anúncio"}
            </p>
            : <ul className="divide-y">
              {visible.map((account) => {
                const enabled = available(account);
                return (
                  <li key={account.id}>
                    <label className={cn("flex items-center gap-3 px-5 py-3 transition-colors", enabled ? "cursor-pointer hover:bg-muted/60 has-data-[state=checked]:bg-accent/60" : "cursor-default")}>
                      <Checkbox
                        checked={account.connected || selected.includes(account.id)}
                        disabled={!enabled || saving}
                        onCheckedChange={() => toggle(account.id)}
                      />
                      <span className="min-w-0 flex-1 leading-5">
                        <span className={cn("block truncate text-sm font-medium", !enabled && "text-muted-foreground")}>{account.name}</span>
                        <span className="block truncate text-[13px] tabular-nums text-muted-foreground">
                          {account.id.replace("act_", "")}{account.currency && ` (${account.currency})`}
                        </span>
                      </span>
                      {!enabled && (
                        <span className={cn("shrink-0 text-[13px]", account.connected ? "text-[var(--color-success)]" : "text-muted-foreground")}>
                          {account.connected ? "Integrada" : "Inativa na Meta"}
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <p className="text-[13px] tabular-nums text-muted-foreground" aria-live="polite">
            {selected.length === 0 ? "Nenhuma marcada" : selected.length === 1 ? "1 marcada" : `${selected.length} marcadas`}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" disabled={saving} onClick={onClose}>Fechar</Button>
            <Button disabled={!selected.length || saving} onClick={save}>{saving ? "Integrando" : "Integrar"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
