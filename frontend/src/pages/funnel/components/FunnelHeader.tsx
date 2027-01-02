import { PageHeader } from "@/components/PageHeader";
import {
  RiLayoutLeftLine, RiLayoutColumnLine,
  RiRefreshLine,
} from "@remixicon/react";
import { FilterSelect } from "@/components/FilterPanel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DateFilter, type DatePreset } from "@/components/DateFilter";

export type FunnelViewMode = "conversion" | "recovery" | "compare";

interface FunnelHeaderProps {
  products: { id: string; name: string }[];
  selectedProduct: string;
  onProductChange: (id: string) => void;
  anchor: string;
  onAnchorChange: (value: string) => void;
  stages: string[];
  viewMode: FunnelViewMode;
  onViewModeChange: (mode: FunnelViewMode) => void;
  datePreset: DatePreset;
  dateStart: string;
  dateEnd: string;
  onDatePresetChange: (preset: DatePreset) => void;
  onDateStartChange: (value: string) => void;
  onDateEndChange: (value: string) => void;
}

export function FunnelHeader({
  products, selectedProduct, onProductChange,
  anchor, onAnchorChange, stages,
  viewMode, onViewModeChange,
  datePreset, dateStart, dateEnd,
  onDatePresetChange, onDateStartChange, onDateEndChange,
}: FunnelHeaderProps) {
  const showFilters = viewMode !== "compare";

  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Funil">
        <FunnelTabs viewMode={viewMode} onViewModeChange={onViewModeChange} />
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <DateFilter
          preset={datePreset}
          dateStart={dateStart}
          dateEnd={dateEnd}
          onPresetChange={onDatePresetChange}
          onDateStartChange={onDateStartChange}
          onDateEndChange={onDateEndChange}
        />
        {showFilters && products.length > 0 && <>
          <FilterSelect label="Produto" value={selectedProduct} onChange={onProductChange}
            options={products.map((p) => ({ value: p.id, label: p.name }))} />
          {viewMode === "conversion" && (
            <FilterSelect label="Conversão sobre" value={anchor} onChange={onAnchorChange}
              options={[{ value: "previous", label: "Etapa anterior" }, ...stages.map((stage) => ({ value: stage, label: stage }))]} />
          )}
        </>}
      </div>
    </div>
  );
}

function FunnelTabs({
  viewMode, onViewModeChange,
}: {
  viewMode: FunnelViewMode;
  onViewModeChange: (mode: FunnelViewMode) => void;
}) {
  const tabs: { mode: FunnelViewMode; label: string; icon: typeof RiLayoutLeftLine }[] = [
    { mode: "conversion", label: "Conversão", icon: RiLayoutLeftLine },
    { mode: "recovery", label: "Recuperação", icon: RiRefreshLine },
    { mode: "compare", label: "Comparação", icon: RiLayoutColumnLine },
  ];

  return (
    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-secondary">
      {tabs.map(({ mode, label, icon: Icon }) => (
        <Button
          key={mode}
          variant="ghost"
          size="sm"
          onClick={() => onViewModeChange(mode)}
          className={cn(
            "gap-1.5 text-xs rounded-md",
            viewMode === mode ? "bg-card text-foreground shadow-xs hover:bg-card dark:bg-accent dark:hover:bg-accent" : "text-muted-foreground",
          )}
        >
          <Icon className="size-3.5" />
          {label}
        </Button>
      ))}
    </div>
  );
}
