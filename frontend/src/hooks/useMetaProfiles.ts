import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { apiRequest } from "@/services/api";

export interface MetaProfile { id: string; name: string; expired: boolean }

export interface ProfileAdAccount {
  id: string;
  name: string;
  currency: string | null;
  status: number | null;
  connected: boolean;
  from_profile: boolean;
}

const endpoint = "/facebook/oauth";
const loginErrors: Record<string, string> = {
  cancelled: "A autorização da Meta foi cancelada.",
  invalid: "A tentativa de conexão expirou. Abra o login da Meta novamente.",
  failed: "A Meta não concluiu a autorização. Verifique o acesso a anúncios e tente novamente.",
};

export const fetchProfileAccounts = (profileId: string) =>
  apiRequest<ProfileAdAccount[]>(`${endpoint}/profiles/${profileId}/accounts`);

export const addProfileAccounts = (profileId: string, accountIds: string[]) =>
  apiRequest<{ added: number }>(`${endpoint}/profiles/${profileId}/accounts`, {
    method: "POST", body: { account_ids: accountIds },
  });

export function useMetaProfiles() {
  const [data, setData] = useState<{ enabled: boolean; profiles: MetaProfile[] }>();
  const [failed, setFailed] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    let active = true;
    void apiRequest<{ enabled: boolean; profiles: MetaProfile[] }>(`${endpoint}/profiles`)
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const result = searchParams.get("meta_login");
    if (!data || !result) return;
    if (result === "connected") toast.success("Perfil conectado. Agora escolha as contas de anúncio.");
    else toast.error(loginErrors[result] ?? "Não foi possível conectar o perfil.");
    const next = new URLSearchParams(searchParams);
    next.delete("meta_login");
    setSearchParams(next, { replace: true });
  }, [data, searchParams, setSearchParams]);

  const connect = async () => {
    setConnecting(true);
    try {
      const { url } = await apiRequest<{ url: string }>(`${endpoint}/start`, { method: "POST" });
      window.location.assign(url);
    } catch (error) {
      setConnecting(false);
      toast.error(error instanceof Error ? error.message : "Não foi possível abrir o login da Meta.");
    }
  };

  return { profiles: data?.profiles ?? [], enabled: data?.enabled ?? false, loading: !data && !failed, failed, connecting, connect };
}
