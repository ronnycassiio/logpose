import { PageHeader } from "@/components/PageHeader";
import {
  RiLayoutLeftLine, RiLayoutColumnLine,
  RiRefreshLine,
} from "@remixicon/react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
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

      <div className="flex flex-wrap items-end gap-3 rounded-lg bg-card px-4 py-3">
        <DateFilter
          preset={datePreset}
          dateStart={dateStart}
          dateEnd={dateEnd}
          onPresetChange={onDatePresetChange}
          onDateStartChange={onDateStartChange}
          onDateEndChange={onDateEndChange}
        />

        {showFilters && products.length > 0 && (
          <>
            <div className="w-52">
              <Label className="mb-1 block text-xs font-medium text-muted-foreground">Produto</Label>
              <Select value={selectedProduct} onValueChange={onProductChange}>
                <SelectTrigger className="h-9 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {viewMode === "conversion" && (
              <div className="w-52">
                <Label className="mb-1 block text-xs font-medium text-muted-foreground">Conversão em relação a</Label>
                <Select value={anchor} onValueChange={onAnchorChange}>
                  <SelectTrigger className="h-9 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="previous">Etapa anterior</SelectItem>
                    {stages.map((stage) => (
                      <SelectItem key={stage} value={stage}>
                        <span className="flex items-center gap-1.5">
                          {stage}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}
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
    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-muted">
      {tabs.map(({ mode, label, icon: Icon }) => (
        <Button
          key={mode}
          variant="ghost"
          size="sm"
          onClick={() => onViewModeChange(mode)}
          className={cn(
            "gap-1.5 text-xs rounded-md",
            viewMode === mode && "bg-accent text-accent-foreground hover:bg-accent",
          )}
        >
          <Icon className="size-3.5" />
          {label}
        </Button>
      ))}
    </div>
  );
}
