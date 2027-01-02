import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { Page, PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useFacebookAccounts } from "@/hooks/useFacebookAccounts";
import { useMetaProfiles, type MetaProfile } from "@/hooks/useMetaProfiles";
import { invalidateCacheByPrefix } from "@/lib/queryCache";
import type { FacebookAccountAPI } from "@/services/integrations";
import { AccountsPanel } from "./components/AccountsPanel";
import { ChooseAccountsModal } from "./components/ChooseAccountsModal";
import { ProfilesPanel } from "./components/ProfilesPanel";
import { SyncAccountsModal } from "./components/SyncAccountsModal";
import { UpdateTokenModal } from "./components/UpdateTokenModal";

export default function FacebookAdsPage() {
  const { accounts, isLoading, removeAccount, syncAccounts, updateToken, reload } = useFacebookAccounts();
  const meta = useMetaProfiles();
  const [choosing, setChoosing] = useState<MetaProfile | null>(null);
  const [syncTarget, setSyncTarget] = useState<FacebookAccountAPI | null>(null);
  const [tokenTarget, setTokenTarget] = useState<FacebookAccountAPI | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FacebookAccountAPI | null>(null);
  const [busy, setBusy] = useState(false);

  const counts: Record<string, number> = {};
  for (const { meta_profile_id: id } of accounts) if (id) counts[id] = (counts[id] ?? 0) + 1;

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await removeAccount(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      toast.error("Não foi possível remover a conta");
    } finally {
      setBusy(false);
    }
  };

  const confirmToken = async (accessToken: string) => {
    if (!tokenTarget) return;
    setBusy(true);
    try {
      // Contas do mesmo BM entraram com o mesmo token.
      const group = tokenTarget.business_id
        ? accounts.filter((account) => account.business_id === tokenTarget.business_id && !account.meta_profile_id)
        : [tokenTarget];
      await Promise.all(group.map((account) => updateToken(account.id, accessToken)));
      setTokenTarget(null);
      toast.success("Token atualizado");
    } catch {
      toast.error("Não foi possível atualizar o token");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader title="Facebook Ads" description="Perfis e contas de anúncio que alimentam os gastos">
        {meta.enabled && (
          <Button className="h-9" disabled={meta.connecting} onClick={meta.connect}>
            {meta.connecting ? "Abrindo a Meta" : "Conectar perfil"}
          </Button>
        )}
      </PageHeader>
      <ProfilesPanel
        profiles={meta.profiles} loading={meta.loading} failed={meta.failed} enabled={meta.enabled}
        connecting={meta.connecting} counts={counts} onConnect={meta.connect} onChooseAccounts={setChoosing}
      />
      <AccountsPanel
        accounts={accounts} isLoading={isLoading}
        profileNames={Object.fromEntries(meta.profiles.map((profile) => [profile.id, profile.name]))}
        onDelete={setDeleteTarget} onSync={setSyncTarget} onUpdateToken={setTokenTarget}
      />

      {choosing && (
        <ChooseAccountsModal
          key={choosing.id} profile={choosing} onClose={() => setChoosing(null)}
          onSaved={() => {
            invalidateCacheByPrefix("facebook-accounts");
            invalidateCacheByPrefix("dashboard");
            return reload();
          }}
        />
      )}
      <SyncAccountsModal
        open={!!syncTarget} onOpenChange={(open) => !open && setSyncTarget(null)} onSync={syncAccounts}
        prefillBusinessId={syncTarget?.business_id ?? undefined} sourceAccountId={syncTarget?.id}
      />
      <UpdateTokenModal
        open={!!tokenTarget} onOpenChange={(open) => !open && setTokenTarget(null)} onUpdate={confirmToken}
        accountLabel={tokenTarget?.label ?? ""} isLoading={busy}
      />
      <ConfirmDeleteModal
        open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)} onConfirm={confirmDelete}
        isLoading={busy} title="Remover conta"
        description={`Os gastos de "${deleteTarget?.label}" deixam de entrar no GPTracking. A conta continua normal na Meta e pode ser integrada de novo.`}
      />
    </Page>
  );
}
