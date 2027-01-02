import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { renameWebhook, saveWebhookSecret, type WebhookEndpointAPI } from "@/services/integrations";
import { platformNames } from "@/utils/platforms";

interface EditWebhookModalProps {
  endpoint: WebhookEndpointAPI;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
  onDelete: () => void;
  onOpenGuide: () => void;
}

export function EditWebhookModal({ endpoint, onClose, onSaved, onDelete, onOpenGuide }: EditWebhookModalProps) {
  const [name, setName] = useState(endpoint.name);
  const [secret, setSecret] = useState("");
  const [saved, setSaved] = useState(!!endpoint.signature && endpoint.signature !== "none");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const isZedy = endpoint.platform === "zedy";
  const secretLabel = isZedy ? "Token do webhook" : "Chave secreta";

  const run = async (action: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    try {
      await action();
      await onSaved();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : failure);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const done = await run(async () => {
      if (name.trim() !== endpoint.name) await renameWebhook(endpoint.id, name.trim());
      if (secret.trim()) await saveWebhookSecret(endpoint.id, secret.trim());
    }, "Não foi possível salvar");
    if (done) { toast.success("Webhook atualizado"); onClose(); }
  };

  const removeSecret = async () => {
    if (!confirming) { setConfirming(true); return; }
    if (await run(() => saveWebhookSecret(endpoint.id, null), "Não foi possível remover")) {
      setSaved(false);
      setConfirming(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-[420px]">
        <DialogHeader><DialogTitle>Editar webhook</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="edit-webhook-name">Nome</Label>
            <Input id="edit-webhook-name" autoComplete="off" required maxLength={100} disabled={busy} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          {endpoint.signature && (
            <div className="grid gap-1.5">
              <Label htmlFor={saved ? undefined : "edit-webhook-secret"}>{secretLabel}</Label>
              {saved ? (
                <div className="flex h-8 items-center justify-between rounded-lg border border-input bg-muted/50 pl-3 pr-1">
                  <span aria-label="Salva" className="text-sm tracking-widest text-muted-foreground">••••••••••••</span>
                  <Button type="button" size="xs" variant={confirming ? "destructive" : "ghost"} disabled={busy} onClick={removeSecret}
                    className={confirming ? "h-6" : "h-6 text-destructive hover:text-destructive"}>
                    {confirming ? "Confirmar remoção" : "Remover"}
                  </Button>
                </div>
              ) : (
                <Input id="edit-webhook-secret" type="password" autoComplete="new-password" disabled={busy} value={secret}
                  placeholder={`Cole ${isZedy ? "o token" : "a chave"} da ${platformNames[endpoint.platform]}`} onChange={(event) => setSecret(event.target.value)} />
              )}
            </div>
          )}
          <button type="button" onClick={onOpenGuide} className="w-fit text-xs text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            Ver passo a passo
          </button>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={busy} onClick={onDelete} className="text-destructive hover:text-destructive sm:mr-auto">Excluir</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={busy || !name.trim()}>{busy ? "Salvando" : "Salvar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
