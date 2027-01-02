import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { invalidateCacheByPrefix } from "@/lib/queryCache";
import { apiRequest } from "@/services/api";

type MetaProfile = { id: string; name: string; expired: boolean };
type AdAccount = {
  id: string;
  name: string;
  currency: string | null;
  status: number | null;
  connected: boolean;
  from_profile: boolean;
};

const endpoint = "/facebook/oauth";
const loginErrors: Record<string, string> = {
  cancelled: "A autorização da Meta foi cancelada.",
  invalid: "A tentativa de conexão expirou. Abra o login da Meta novamente.",
  failed: "A Meta não concluiu a autorização. Verifique o acesso a anúncios e tente novamente.",
};

export function MetaProfiles({ onAccountsChanged }: { onAccountsChanged: () => Promise<unknown> }) {
  const [configuration, setConfiguration] = useState<{ enabled: boolean; profiles: MetaProfile[] }>();
  const [profileId, setProfileId] = useState<string>();
  const [accounts, setAccounts] = useState<AdAccount[]>();
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string>();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    let active = true;
    void apiRequest<{ enabled: boolean; profiles: MetaProfile[] }>(`${endpoint}/profiles`)
      .then((result) => { if (active) setConfiguration(result); })
      .catch(() => { if (active) setConfiguration(undefined); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!configuration) return;
    const result = searchParams.get("meta_login");
    if (!result) return;
    if (result === "connected") toast.success("Perfil autorizado. Escolha as contas de anúncio para integrar.");
    else toast.error(loginErrors[result] ?? "Não foi possível conectar o perfil.");
    const next = new URLSearchParams(searchParams);
    next.delete("meta_login");
    setSearchParams(next, { replace: true });
  }, [configuration, searchParams, setSearchParams]);

  async function connect() {
    setStarting(true);
    try {
      const { url } = await apiRequest<{ url: string }>(`${endpoint}/start`, { method: "POST" });
      window.location.assign(url);
    } catch (error) {
      setStarting(false);
      toast.error(error instanceof Error ? error.message : "Não foi possível abrir o login da Meta.");
    }
  }

  async function chooseProfile(id: string) {
    setProfileId(id);
    setSelected([]);
    setAccounts(undefined);
    setError(undefined);
    setLoading(true);
    try {
      setAccounts(await apiRequest<AdAccount[]>(`${endpoint}/profiles/${id}/accounts`));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível listar as contas.");
    } finally {
      setLoading(false);
    }
  }

  async function saveAccounts() {
    if (!profileId || !selected.length) return;
    setSaving(true);
    try {
      const { added } = await apiRequest<{ added: number }>(`${endpoint}/profiles/${profileId}/accounts`, {
        method: "POST", body: { account_ids: selected },
      });
      toast.success(added === 0 ? "As contas selecionadas já estavam integradas." : `Contas integradas: ${added}`);
      invalidateCacheByPrefix("facebook-accounts");
      invalidateCacheByPrefix("dashboard");
      await Promise.all([onAccountsChanged(), chooseProfile(profileId)]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível integrar as contas.");
    } finally {
      setSaving(false);
    }
  }

  if (!configuration || (!configuration.enabled && !configuration.profiles.length)) return null;

  return (
    <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Perfis do Facebook</h2>
          <p className="mt-1 text-xs text-muted-foreground">Escolha as contas de anúncio que entram no GPTracking.</p>
        </div>
        {configuration.enabled && (
          <Button size="sm" onClick={connect} disabled={starting}>
            {starting ? "Abrindo a Meta…" : "Conectar perfil"}
          </Button>
        )}
      </div>
      {configuration.profiles.length > 0 && (
        <div className="mt-4 divide-y divide-border">
          {configuration.profiles.map((profile) => (
            <div key={profile.id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">{profile.name}
                  {profile.expired && <span className="ml-2 text-xs text-muted-foreground">Autorização expirada</span>}
                </div>
                <Button size="sm" variant="outline" disabled={loading || saving || (profile.expired && starting)}
                  onClick={() => profile.expired ? void connect() : profileId === profile.id
                    ? setProfileId(undefined) : void chooseProfile(profile.id)}>
                  {profile.expired ? "Reconectar" : profileId === profile.id ? "Recolher" : "Ver contas"}
                </Button>
              </div>
              {profileId === profile.id && (
                <div className="mt-3">
                  {loading && <p className="text-sm text-muted-foreground">Buscando contas de anúncio…</p>}
                  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                  {accounts?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conta disponível neste perfil.</p>}
                  {!!accounts?.length && (
                    <>
                      <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-md border border-border">
                        {accounts.map((account) => (
                          <li key={account.id}>
                            <label className="flex items-center gap-3 px-3 py-2 text-sm">
                              <input type="checkbox" className="size-4 accent-primary"
                                disabled={account.connected || account.status !== 1 || saving}
                                checked={account.connected || selected.includes(account.id)}
                                onChange={(event) => setSelected((previous) => event.target.checked
                                  ? [...previous, account.id] : previous.filter((id) => id !== account.id))} />
                              <span className="min-w-0 flex-1">
                                <span className="block break-words">{account.name}</span>
                                <span className="text-xs text-muted-foreground">{account.id} {account.currency}</span>
                              </span>
                              <span className="text-right text-xs text-muted-foreground">
                                {account.connected ? "Integrada" : account.status === 1 ? "Ativa na Meta" : "Indisponível"}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                      <Button className="mt-3" size="sm" disabled={!selected.length || saving} onClick={saveAccounts}>
                        {saving ? "Integrando…" : `Integrar selecionadas (${selected.length})`}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
