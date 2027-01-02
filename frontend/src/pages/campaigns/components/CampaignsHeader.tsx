import { PageHeader } from "@/components/PageHeader";
import { RiSearchLine, RiAddLine, RiSettings3Line } from "@remixicon/react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { ColumnPreset } from "./columnPresets";
import { BlurToggle, type BlurState } from "./BlurToggle";
import { UtmParamsGuide } from "./UtmParamsGuide";
import { RefreshButton } from "@/components/RefreshButton";
import type { UnidentifiedProduct } from "@/services/campaigns";
import { PresetTab } from "./PresetTab";

interface CampaignsHeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  presets: ColumnPreset[];
  activePresetId: string;
  onPresetChange: (id: string) => void;
  onCreatePreset: () => void;
  onEditPreset?: (preset: ColumnPreset) => void;
  onDeletePreset?: (presetId: string) => void;
  blur: BlurState;
  onBlurChange: (blur: BlurState) => void;
  unidentifiedProducts?: UnidentifiedProduct[];
  onRefresh: () => Promise<void>;
  onOpenSettings: () => void;
  /** IDs of built-in (non-editable) presets */
  defaultPresetIds?: string[];
}

export function CampaignsHeader({
  search, onSearchChange,
  presets, activePresetId, onPresetChange, onCreatePreset,
  onEditPreset, onDeletePreset,
  blur, onBlurChange, unidentifiedProducts, onRefresh, onOpenSettings,
  defaultPresetIds = [],
}: CampaignsHeaderProps) {
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Campanhas">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
          <div className="relative w-full sm:w-auto">
            <RiSearchLine className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Buscar campanha"
              aria-label="Buscar campanha"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8 w-full sm:w-[200px] h-8 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="gap-1.5 h-8 hidden sm:flex"
              onClick={() => navigate("/campaigns/create")}
            >
              <RiAddLine className="size-4" />
              Nova campanha
            </Button>
            <BlurToggle
              blur={blur}
              onBlurChange={onBlurChange}
              unidentifiedProducts={unidentifiedProducts}
            />
            <UtmParamsGuide />
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={onOpenSettings}
              title="Configurações dos KPIs"
            >
              <RiSettings3Line className="size-4" />
            </Button>
            <RefreshButton onRefresh={onRefresh} />
          </div>
        </div>
      </PageHeader>

      {/* Preset tabs */}
      <div className="flex items-center gap-1 p-0.5 rounded-lg bg-secondary w-fit overflow-x-auto max-w-full">
        {presets.map((preset) => {
          const isDefault = defaultPresetIds.includes(preset.id);
          return (
            <PresetTab
              key={preset.id}
              preset={preset}
              isActive={activePresetId === preset.id}
              isDefault={isDefault}
              onClick={() => onPresetChange(preset.id)}
              onEdit={onEditPreset && !isDefault ? () => onEditPreset(preset) : undefined}
              onDelete={onDeletePreset && !isDefault ? () => onDeletePreset(preset.id) : undefined}
            />
          );
        })}
        <Button
          variant="ghost"
          size="icon"
          className="size-7 rounded-md text-muted-foreground hover:text-foreground"
          onClick={onCreatePreset}
        >
          <RiAddLine className="size-3.5" />
        </Button>
      </div>
    </>
  );
}
