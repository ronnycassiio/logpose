import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useMemo, useCallback, useEffect } from "react";
import { CampaignsHeader } from "./components/CampaignsHeader";
import { CampaignsTable } from "./components/CampaignsTable";
import { BottleneckTabs } from "./components/BottleneckTabs";
import { CampaignsKpis } from "./components/CampaignsKpis";
import { PresetDrawer } from "./components/PresetDrawer";
import { KpiColorsDrawer } from "./components/KpiColorsDrawer";
import { KpiColorsProvider } from "./components/KpiColorsContext";
import {
  defaultCampaignFilters,
  type CampaignFilterState,
} from "./components/CampaignsInlineFilters";
import { defaultPresets, type ColumnPreset } from "./components/columnPresets";
import type { BlurState } from "./components/BlurToggle";
import { QuickFiltersBadges } from "@/components/QuickFiltersBadges";
import { AddValueFilterPopover } from "@/components/AddValueFilterPopover";
import { useCampaigns, useCampaignPresets } from "@/hooks/useCampaigns";
import { useCampaignTags } from "@/hooks/useCampaignTags";
import { useCampaignMarkers } from "@/hooks/useCampaignMarkers";
import { useVturbAccounts } from "@/hooks/useVturbAccounts";

import { campaignToMetricRow } from "./components/mappers";
import type { CampaignData } from "@/services/campaigns";
import { CampaignsLoading } from "./components/CampaignsLoading";
import { filterCampaigns } from "./components/filterCampaigns";
import { getDefaultDateRange, computeDateRange } from "./components/dateHelpers";
import { useQuickFilters } from "./components/useQuickFilters";
import type { ValueFilter } from "@/components/ValueFiltersSection";
import { useCampaignPageData } from "@/hooks/useCampaignPageData";
import { useKpiColors } from "@/hooks/useKpiColors";
import { invalidateCacheByPrefix } from "@/lib/queryCache";

const DEFAULT_PRESET_IDS = defaultPresets.map((p) => p.id);

export default function CampaignsPage() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CampaignFilterState>(defaultCampaignFilters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<ColumnPreset | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [blur, setBlur] = useState<BlurState>({
    name: false, values: false, hideUnidentified: false, hiddenProducts: [],
  });

  const { tagsMap, allUniqueTags, updateTags } = useCampaignTags();
  const { markersMap, saveMarker } = useCampaignMarkers();
  const { accounts: vturbAccounts } = useVturbAccounts();
  const hasVturb = vturbAccounts.length > 0;
  const { kpiColors, save: saveKpiColors } = useKpiColors();

  const { presets: dbPresets, addPreset, editPreset, removePreset } = useCampaignPresets();
  const allPresets: ColumnPreset[] = useMemo(() => {
    const fromDb = dbPresets.map((p) => ({ id: String(p.id), name: p.name, columns: p.columns }));
    return [...defaultPresets, ...fromDb];
  }, [dbPresets]);
  const [activePresetId, setActivePresetId] = useState(defaultPresets[0].id);
  const activePreset = allPresets.find((p) => p.id === activePresetId) || allPresets[0];

  const defaultDR = getDefaultDateRange();
  const [dateStart, setDateStart] = useState(defaultDR.start);
  const [dateEnd, setDateEnd] = useState(defaultDR.end);

  // Com a aba aberta na virada do dia, "Hoje" e "Ontem" acompanham a nova data.
  const datePreset = filters.dateRange.preset;
  useEffect(() => {
    if (datePreset === "custom") return;
    const timer = setInterval(() => {
      const range = computeDateRange(datePreset);
      setDateStart(range.start);
      setDateEnd(range.end);
    }, 60_000);
    return () => clearInterval(timer);
  }, [datePreset]);

  const {
    campaigns, unidentified, accountErrors, isLoading, error,
    accounts: fbAccounts, activeAccountId, setSelectedAccountId,
    toggle, changeBudget, silentReload,
  } = useCampaigns(dateStart, dateEnd);

  const handleRefresh = useCallback(async () => {
    invalidateCacheByPrefix("campaigns");
    await silentReload();
  }, [silentReload]);

  const unidentifiedProducts = unidentified?.products ?? [];

  const allRows = useMemo(() => {
    const rows: CampaignData[] = [...campaigns];
    if (!unidentified || unidentified.sales <= 0) return rows;
    if (blur.hideUnidentified) return rows;

    if (blur.hiddenProducts.length > 0 && unidentifiedProducts.length > 0) {
      const visibleProducts = unidentifiedProducts.filter(
        (p) => !blur.hiddenProducts.includes(p.name),
      );
      if (visibleProducts.length === 0) return rows;
      const filteredSales = visibleProducts.reduce((s, p) => s + p.sales, 0);
      const filteredRevenue = visibleProducts.reduce((s, p) => s + p.revenue, 0);
      rows.push({
        ...unidentified,
        sales: filteredSales,
        revenue: filteredRevenue,
        profit: visibleProducts.reduce((s, p) => s + (p.profit ?? p.revenue), 0),
      });
    } else {
      rows.push(unidentified);
    }
    return rows;
  }, [campaigns, unidentified, blur.hideUnidentified, blur.hiddenProducts, unidentifiedProducts]);

  const filtered = useMemo(
    () => filterCampaigns(allRows, search, filters, tagsMap, markersMap),
    [allRows, search, filters, tagsMap, markersMap],
  );

  const quickFilters = useQuickFilters({
    filters,
    markersMap,
    tags: allUniqueTags,
  });

  const handleFilterChange = (key: string, value: string) => {
    if (key === "dateRange") {
      if (value.startsWith("custom|")) {
        const [, start, end] = value.split("|");
        setFilters((p) => ({ ...p, dateRange: { preset: "custom" as any, startDate: start, endDate: end } }));
        setDateStart(start);
        setDateEnd(end);
      } else {
        setFilters((p) => ({ ...p, dateRange: { preset: value as any, startDate: "", endDate: "" } }));
        const range = computeDateRange(value);
        setDateStart(range.start);
        setDateEnd(range.end);
      }
    } else if (key === "status") setFilters((p) => ({ ...p, status: value }));
    else if (key === "objective") setFilters((p) => ({ ...p, objective: value }));
    else if (key === "bidStrategy") setFilters((p) => ({ ...p, bidStrategy: value }));
    else if (key === "budgetType") setFilters((p) => ({ ...p, budgetType: value }));
    else if (key === "product") setFilters((p) => ({ ...p, product: value }));
    else if (key === "video") setFilters((p) => ({ ...p, video: value }));
    else if (key === "checkout") setFilters((p) => ({ ...p, checkout: value }));
    else if (key === "tag") setFilters((p) => ({ ...p, tag: value }));
    else if (key.startsWith("vf_")) {
      const id = key.replace("vf_", "");
      setFilters((p) => ({ ...p, valueFilters: p.valueFilters.filter((f) => f.id !== id) }));
    }
  };

  const addValueFilter = (vf: ValueFilter) => {
    setFilters((p) => ({ ...p, valueFilters: [...p.valueFilters, vf] }));
  };

  const handleSavePreset = async (preset: ColumnPreset) => {
    if (editingPreset) {
      await editPreset(Number(preset.id), preset.name, preset.columns);
    } else {
      await addPreset(preset.name, preset.columns);
    }
    setEditingPreset(null);
  };

  const handleEditPreset = (preset: ColumnPreset) => {
    setEditingPreset(preset);
    setDrawerOpen(true);
  };

  const handleDeletePreset = async (presetId: string) => {
    await removePreset(Number(presetId));
    if (activePresetId === presetId) {
      setActivePresetId(defaultPresets[0].id);
    }
  };

  const metricsForKpi = filtered.map(campaignToMetricRow);
  useCampaignPageData(filtered, filters, dateStart, dateEnd);

  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
      <CampaignsHeader
        search={search}
        onSearchChange={setSearch}
        presets={allPresets}
        activePresetId={activePresetId}
        onPresetChange={setActivePresetId}
        onCreatePreset={() => { setEditingPreset(null); setDrawerOpen(true); }}
        onEditPreset={handleEditPreset}
        onDeletePreset={handleDeletePreset}
        blur={blur}
        onBlurChange={setBlur}
        unidentifiedProducts={unidentifiedProducts}
        onRefresh={handleRefresh}
        onOpenSettings={() => setSettingsOpen(true)}
        defaultPresetIds={DEFAULT_PRESET_IDS}
      />
      <section aria-label="Filtros" className="flex flex-wrap items-center gap-2">
        {fbAccounts.length > 0 && (
          <Select value={activeAccountId ? String(activeAccountId) : "all"} onValueChange={(value) => setSelectedAccountId(value === "all" ? undefined : Number(value))}>
            <SelectTrigger aria-label="Conta de anúncio" className="max-w-60 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as contas</SelectItem>
              {fbAccounts.map((account) => <SelectItem key={account.id} value={String(account.id)}>{account.label}{account.token_valid ? "" : " (reconectar)"}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <QuickFiltersBadges filters={quickFilters} onChange={handleFilterChange} />
        <AddValueFilterPopover onAdd={addValueFilter} />
      </section>
      <CampaignsKpis data={metricsForKpi} />
      {!!accountErrors.length && !error && (
        <ul role="status" className="text-sm text-muted-foreground">
          {accountErrors.map((message) => <li key={message}>{message}</li>)}
        </ul>
      )}
      {isLoading ? (
        <CampaignsLoading />
      ) : error ? (
        <div role="alert" className="text-center py-12 text-destructive">
          {error}
        </div>
      ) : activePresetId === "gargalos" ? (
        <BottleneckTabs data={filtered} hasVturb={hasVturb} dateStart={dateStart} dateEnd={dateEnd} />
      ) : (
        <div className="campaigns-board"><KpiColorsProvider value={kpiColors}>
          <CampaignsTable
            key={`${activeAccountId}|${dateStart}|${dateEnd}`}
            data={filtered}
            columns={activePreset.columns}
            blur={blur}
            tagsMap={tagsMap}
            markersMap={markersMap}
            onToggle={toggle}
            onBudgetChange={changeBudget}
            onSaveTags={async (id, tags) => { await updateTags(id, tags); }}
            onSaveMarker={async (id, type, refId, refLabel) => {
              await saveMarker(id, type, refId, refLabel);
            }}
            showAccounts={!activeAccountId}
            dateStart={dateStart}
            dateEnd={dateEnd}
          />
        </KpiColorsProvider></div>
      )}
      <PresetDrawer
        open={drawerOpen}
        onOpenChange={(open) => {
          setDrawerOpen(open);
          if (!open) setEditingPreset(null);
        }}
        onSave={handleSavePreset}
        editingPreset={editingPreset}
      />
      <KpiColorsDrawer
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        kpiColors={kpiColors}
        onSave={saveKpiColors}
      />
    </div>
  );
}
