import { useState } from "react";
import { RiAddLine, RiUploadCloud2Line } from "@remixicon/react";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { Page, PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWebhooks } from "@/hooks/useWebhooks";
import type { WebhookEndpointAPI } from "@/services/integrations";
import type { WebhookPlatform } from "@/utils/platforms";
import { AddPlatformPanel } from "./components/AddPlatformPanel";
import { CreateWebhookModal } from "./components/CreateWebhookModal";
import { EditWebhookModal } from "./components/EditWebhookModal";
import { ImportModal } from "./components/ImportModal";
import { IntegrationGuide } from "./components/IntegrationGuide";
import { WebhookList } from "./components/WebhookList";

export default function WebhooksPage() {
  const { endpoints, isLoading, addWebhook, removeWebhook, reload } = useWebhooks();
  const [creating, setCreating] = useState<WebhookPlatform | null>(null);
  const [guide, setGuide] = useState<WebhookPlatform | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<WebhookEndpointAPI | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WebhookEndpointAPI | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (platform: WebhookPlatform, name: string) => {
    setBusy(true);
    try {
      await addWebhook(platform, name);
      setCreating(null);
      toast.success("Webhook criado. Agora copie a URL e cole no checkout.");
    } catch {
      toast.error("Não foi possível criar o webhook");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await removeWebhook(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      toast.error("Não foi possível excluir o webhook");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader title="Webhooks">
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          <RiUploadCloud2Line className="size-4" />
          Importar dados
        </Button>
        <Button onClick={() => setCreating("yampi")}>
          <RiAddLine className="size-4" />
          Novo webhook
        </Button>
      </PageHeader>

      {isLoading ? <Skeleton className="h-32 rounded-lg" />
        : endpoints.length ? <WebhookList endpoints={endpoints} onEdit={setEditing} />
        : <AddPlatformPanel onSelect={setCreating} />}

      {creating && <CreateWebhookModal initial={creating} onClose={() => setCreating(null)} onCreate={create} isLoading={busy} />}
      {guide && <IntegrationGuide initial={guide} onClose={() => setGuide(null)} />}
      {editing && (
        <EditWebhookModal key={editing.id} endpoint={editing} onClose={() => setEditing(null)} onSaved={reload}
          onDelete={() => { setDeleteTarget(editing); setEditing(null); }}
          onOpenGuide={() => { setGuide(editing.platform as WebhookPlatform); setEditing(null); }} />
      )}
      <ImportModal open={importOpen} onOpenChange={setImportOpen} />
      <ConfirmDeleteModal
        open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} onConfirm={confirmDelete}
        isLoading={busy} title="Excluir webhook"
        description={`A URL de "${deleteTarget?.name}" deixa de funcionar e os próximos pedidos dessa loja não entram mais. Isso não pode ser desfeito.`}
      />
    </Page>
  );
}
