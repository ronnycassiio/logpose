import { useState, useCallback, useRef } from "react";
import { useCachedQuery } from "./useCachedQuery";
import {
  fetchCampaignWorkspace,
  toggleCampaignStatus,
  updateBudget,
  fetchPresets,
  createPreset,
  updatePreset,
  deletePreset,
  fetchCampaignFilterOptions,
  type CampaignData,
  type PresetAPI,
  type CampaignFilterOptionsAPI,
} from "@/services/campaigns";
import { useFacebookAccounts } from "./useFacebookAccounts";
import { invalidateCacheByPrefix } from "@/lib/queryCache";
import { toast } from "sonner";


export function useCampaigns(dateStart: string, dateEnd: string) {
  const { accounts } = useFacebookAccounts();
  const [selectedAccountId, setSelectedAccountId] = useState<number | undefined>();
  const [optimisticOverrides, setOptimisticOverrides] = useState<
    Record<string, { status?: string; budget?: number }>
  >({});

  // Guard against concurrent toggles on the same entity
  const toggleInProgressRef = useRef<Set<string>>(new Set());

  const activeAccountId = accounts.find((account) => account.id === selectedAccountId)?.id;

  const requestKey = `${dateStart}|${dateEnd}`;
  const { data: response, isLoading, error, reload, silentReload } = useCachedQuery<{
    requestKey: string;
    campaigns: CampaignData[];
    unidentified: CampaignData | null;
    account_errors: Record<number, string>;
  }>({
    cachePrefix: "campaigns",
    params: { dateStart, dateEnd },
    queryFn: async () => ({
      ...(await fetchCampaignWorkspace(dateStart, dateEnd)),
      requestKey,
    }),
    enabled: !!dateStart && !!dateEnd,
    autoRefreshMs: 300_000,
  });

  const data = response?.requestKey === requestKey ? response : null;
  // isInitialLoading = loading + no data yet (first load only)
  const isInitialLoading = isLoading && !data;

  const applyOverrides = useCallback(
    (campaigns: CampaignData[]): CampaignData[] =>
      campaigns.map((c) => {
        const override = optimisticOverrides[c.id];
        const updatedAdsets = c.adsets.map((as_) => {
          const asOverride = optimisticOverrides[as_.id];
          const updatedAds = as_.ads.map((ad) => {
            const adOverride = optimisticOverrides[ad.id];
            return adOverride ? { ...ad, ...adOverride } : ad;
          });
          return asOverride
            ? { ...as_, ...asOverride, ads: updatedAds }
            : { ...as_, ads: updatedAds };
        });
        return override
          ? { ...c, ...override, adsets: updatedAdsets }
          : { ...c, adsets: updatedAdsets };
      }),
    [optimisticOverrides],
  );

  const clearOverride = (entityId: string, key: "status" | "budget") => {
    setOptimisticOverrides((prev) => {
      const next = { ...prev };
      if (next[entityId]) {
        next[entityId] = { ...next[entityId] };
        delete next[entityId][key];
        if (Object.keys(next[entityId]).length === 0) delete next[entityId];
      }
      return next;
    });
  };

  const toggle = async (
    entityId: string,
    entityType: "campaign" | "adset" | "ad",
    active: boolean,
    entityName?: string,
    metrics?: Record<string, number>,
    budget?: number,
    accountId?: number,
  ) => {
    if (!accountId) return;

    // Prevent concurrent toggles on the same entity
    if (toggleInProgressRef.current.has(entityId)) return;
    toggleInProgressRef.current.add(entityId);

    const newStatus = active ? "active" : "paused";
    setOptimisticOverrides((prev) => ({
      ...prev,
      [entityId]: { ...prev[entityId], status: newStatus },
    }));
    try {
      await toggleCampaignStatus(
        accountId, entityId, entityType, active,
        entityName, metrics, budget,
      );
      invalidateCacheByPrefix("campaigns");
      // Silent reload — table stays visible, no loading spinner
      await silentReload();
      clearOverride(entityId, "status");
    } catch (error) {
      clearOverride(entityId, "status");
      toast.error(error instanceof Error ? error.message : "Não foi possível alterar o status na Meta.");
    } finally {
      toggleInProgressRef.current.delete(entityId);
    }
  };

  const changeBudget = async (
    entityId: string,
    entityType: "campaign" | "adset",
    dailyBudget: number,
    entityName?: string,
    budgetBefore?: number,
    metrics?: Record<string, number>,
    accountId?: number,
  ) => {
    if (!accountId) throw new Error("Não foi possível identificar a conta de anúncio desta campanha.");
    setOptimisticOverrides((prev) => ({
      ...prev,
      [entityId]: { ...prev[entityId], budget: dailyBudget },
    }));
    try {
      await updateBudget(
        accountId, entityId, entityType, dailyBudget,
        entityName, budgetBefore, metrics,
      );
      invalidateCacheByPrefix("campaigns");
      // Silent reload — no loading spinner
      await silentReload();
      clearOverride(entityId, "budget");
    } catch (error) {
      clearOverride(entityId, "budget");
      throw error;
    }
  };

  const rawCampaigns = (data?.campaigns ?? []).filter((campaign) => !activeAccountId || campaign.account_id === activeAccountId);
  const campaigns = applyOverrides(rawCampaigns);

  return {
    campaigns,
    unidentified: activeAccountId ? null : data?.unidentified ?? null,
    accountErrors: accounts.filter((account) => (!activeAccountId || activeAccountId === account.id) && data?.account_errors?.[account.id])
      .map((account) => `${account.label} — ${data?.account_errors[account.id]}`),
    isLoading: isInitialLoading,
    error,
    accounts,
    activeAccountId,
    setSelectedAccountId,
    toggle,
    changeBudget,
    reload,
    silentReload,
  };
}

export function useCampaignPresets() {
  const { data, isLoading, reload } = useCachedQuery<PresetAPI[]>({
    cachePrefix: "campaign-presets",
    queryFn: fetchPresets,
  });

  const addPreset = async (name: string, columns: string[]) => {
    const p = await createPreset(name, columns);
    invalidateCacheByPrefix("campaign-presets");
    await reload();
    return p;
  };

  const editPreset = async (id: number, name: string, columns: string[]) => {
    const p = await updatePreset(id, name, columns);
    invalidateCacheByPrefix("campaign-presets");
    await reload();
    return p;
  };

  const removePreset = async (id: number) => {
    await deletePreset(id);
    invalidateCacheByPrefix("campaign-presets");
    await reload();
  };

  return { presets: data ?? [], isLoading, addPreset, editPreset, removePreset, reload };
}

const defaultFilterOptions: CampaignFilterOptionsAPI = { products: [], platforms: [] };

export function useCampaignFilterOptions() {
  const { data, isLoading } = useCachedQuery<CampaignFilterOptionsAPI>({
    cachePrefix: "campaign-filter-options",
    queryFn: fetchCampaignFilterOptions,
  });

  return { filterOptions: data ?? defaultFilterOptions, isLoading };
}
