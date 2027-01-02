import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveWebhookSecret, type WebhookEndpointAPI } from "@/services/integrations";

const COPY: Record<string, { label: string; where: string }> = {
  yampi: {
    label: "Chave secreta",
    where: "Na Yampi, abra o webhook que você criou e copie a chave secreta dele.",
  },
  zedy: {
    label: "Token do webhook",
    where: "Na Zedy, copie o token que aparece na tela de Webhook. Não é o de API Tokens.",
  },
};

interface WebhookSecretModalProps {
  endpoint: WebhookEndpointAPI;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}

export function WebhookSecretModal({ endpoint, onClose, onSaved }: WebhookSecretModalProps) {
  const [secret, setSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const copy = COPY[endpoint.platform];
  const hasSecret = endpoint.signature !== "none";

  const save = async (value: string | null) => {
    setSaving(true);
    try {
      await saveWebhookSecret(endpoint.id, value);
      await onSaved();
      toast.success(value ? "Chave salva" : "Chave removida");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a chave");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{copy.label} de {endpoint.name}</DialogTitle>
          <DialogDescription>{copy.where}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => { event.preventDefault(); void save(secret.trim()); }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="webhook-secret">{hasSecret ? "Nova chave" : copy.label}</Label>
            <Input
              id="webhook-secret"
              type="password"
              value={secret}
              onChange={(event) => setSecret(event.target.value)}
              placeholder={hasSecret ? "Cole aqui para substituir a atual" : "Cole aqui"}
              autoComplete="new-password"
              autoFocus
              disabled={saving}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Fica guardada com criptografia e não aparece de novo. Depois que a primeira entrega
              conferir, o GPTracking recusa o que não vier do checkout.
            </p>
          </div>
          <DialogFooter>
            {hasSecret && (
              <Button
                type="button" variant="ghost" disabled={saving} onClick={() => void save(null)}
                className="text-destructive hover:text-destructive sm:mr-auto"
              >
                Remover chave
              </Button>
            )}
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={saving || !secret.trim()}>{saving ? "Salvando" : "Salvar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
