import { useCachedQuery } from "./useCachedQuery";
import {
  fetchFacebookAccounts,
  deleteFacebookAccount,
  syncFacebookAccounts,
  updateFacebookAccountToken,
  type FacebookAccountAPI,
  type SyncResult,
} from "@/services/integrations";
import { invalidateCacheByPrefix } from "@/lib/queryCache";

export function useFacebookAccounts() {
  const { data, isLoading, error, reload } = useCachedQuery<FacebookAccountAPI[]>({
    cachePrefix: "facebook-accounts",
    queryFn: fetchFacebookAccounts,
  });

  const removeAccount = async (id: number) => {
    await deleteFacebookAccount(id);
    invalidateCacheByPrefix("facebook-accounts");
    await reload();
  };

  const syncAccounts = async (
    accessToken: string,
    businessId: string,
    sourceAccountId?: number,
  ): Promise<SyncResult> => {
    const result = await syncFacebookAccounts(accessToken, businessId, sourceAccountId);
    invalidateCacheByPrefix("facebook-accounts");
    await reload();
    return result;
  };

  const updateToken = async (id: number, accessToken: string) => {
    const updated = await updateFacebookAccountToken(id, accessToken);
    invalidateCacheByPrefix("facebook-accounts");
    invalidateCacheByPrefix("dashboard");
    await reload();
    return updated;
  };

  return {
    accounts: data ?? [],
    isLoading,
    error,
    removeAccount,
    syncAccounts,
    updateToken,
    reload,
  };
}
