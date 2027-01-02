import { useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WEBHOOK_PLATFORMS, platformNames, type WebhookPlatform } from "@/utils/platforms";

interface CreateWebhookModalProps {
  initial: WebhookPlatform;
  onClose: () => void;
  onCreate: (platform: WebhookPlatform, name: string) => void;
  isLoading: boolean;
}

export function CreateWebhookModal({ initial, onClose, onCreate, isLoading }: CreateWebhookModalProps) {
  const [platform, setPlatform] = useState(initial);
  const [name, setName] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && !isLoading && onClose()}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Novo webhook</DialogTitle>
          <DialogDescription>A URL para colar no checkout aparece assim que você criar</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (name.trim()) onCreate(platform, name.trim()); }}>
          <div role="group" aria-label="Plataforma" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {WEBHOOK_PLATFORMS.map((item) => (
              <button key={item} type="button" aria-pressed={platform === item} disabled={isLoading} onClick={() => setPlatform(item)}
                className="flex flex-col items-center gap-2 rounded-lg border px-2 py-3 text-[13px] transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-accent/60 aria-pressed:font-medium">
                <PlatformLogo platform={item} size="lg" showLabel={false} />
                {platformNames[item]}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="webhook-name">Nome da loja</Label>
            <Input id="webhook-name" autoFocus autoComplete="off" maxLength={100} required disabled={isLoading}
              placeholder={`Ex: ${platformNames[platform]} loja principal`} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isLoading} onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={!name.trim() || isLoading}>{isLoading ? "Criando" : "Criar webhook"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
