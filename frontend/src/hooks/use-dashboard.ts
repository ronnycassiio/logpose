import { useCallback, useEffect, useState } from "react";
import type { DashboardOverview } from "@/types/dashboard";
import type { CompanySettings } from "@/types/company";
import { fetchDashboardOverview } from "@/services/dashboard";
import { fetchCompanySettings } from "@/services/company";
import { useCachedQuery } from "./useCachedQuery";
import { parseProductFilterValue } from "@/utils/product-filter";

export type DatePreset = "all" | "today" | "yesterday" | "7d" | "this_month" | "last_month" | "custom";

export interface DashboardFilters {
  datePreset: DatePreset;
  dateStart: string;
  dateEnd: string;
  product: string;
  platform: string;
  accountSlug: string;
  trafficSource: string | null;
  metaAccountIds: number[] | null;
  opCostsEnabled: boolean;
}

export const dashboardFilterDefaults: DashboardFilters = {
  datePreset: "today",
  dateStart: "",
  dateEnd: "",
  product: "all",
  platform: "all",
  accountSlug: "all",
  trafficSource: null,
  metaAccountIds: null,
  opCostsEnabled: false,
};

export function useDashboard() {
  const [filters, setFilters] = useState<DashboardFilters>(dashboardFilterDefaults);
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: DashboardOverview; error?: string; updatedAt?: number }>();
  const { product_id, upsell_id } = parseProductFilterValue(filters.product);
  const isCustom = filters.datePreset === "custom";
  const needsDates = isCustom && (!filters.dateStart || !filters.dateEnd || filters.dateStart > filters.dateEnd);
  const queryKey = JSON.stringify({
    preset: filters.datePreset,
    start_date: isCustom ? filters.dateStart : undefined,
    end_date: isCustom ? filters.dateEnd : undefined,
    platform: filters.platform === "all" ? undefined : filters.platform,
    product_id, upsell_id,
    source: filters.trafficSource ?? undefined,
    account_slug: filters.accountSlug === "all" ? undefined : filters.accountSlug,
    meta_accounts: filters.metaAccountIds === null ? undefined : filters.metaAccountIds.join(",") || "none",
  });
  const requestKey = `${reloadCount}:${queryKey}`;
  useEffect(() => {
    if (needsDates) return;
    let current = true;
    fetchDashboardOverview(JSON.parse(queryKey)).then(data => {
      if (current) setResult({ key: requestKey, data, updatedAt: Date.now() });
    }).catch(error => {
      if (current) setResult({ key: requestKey, error: error instanceof Error ? error.message : "Não foi possível carregar o dashboard." });
    });
    return () => { current = false; };
  }, [needsDates, queryKey, requestKey]);

  const reload = useCallback(async () => {
    setReloadCount(count => count + 1);
  }, []);
  const { data: settings } = useCachedQuery<CompanySettings>({
    cachePrefix: "company-settings",
    queryFn: fetchCompanySettings,
  });
  const display = result?.key === requestKey ? result : undefined;
  return { data: display?.data, error: display?.error, needsDates, settings,
    loading: !needsDates && !display, updatedAt: display?.updatedAt, filters, setFilters, reload };
}
