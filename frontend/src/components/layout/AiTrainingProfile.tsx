import { useEffect, useState } from "react";
import { RiMessageAi3Line } from "@remixicon/react";
import { fetchAiTrainingLevel, type AiTrainingLevel } from "@/services/integrations";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function AiTrainingProfile() {
  const [data, setData] = useState<AiTrainingLevel | null>(null);

  useEffect(() => {
    fetchAiTrainingLevel()
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="mx-2 mb-2 rounded-xl bg-sidebar-accent/50 border border-sidebar-border p-3 cursor-default">
            {/* Header */}
            <div className="flex items-center gap-2 mb-2.5">
              <div className="rounded-md bg-sidebar-accent p-1.5">
                <RiMessageAi3Line className="size-3.5 text-sidebar-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-sidebar-foreground leading-tight">
                  GPTracking AI
                </p>
                <p className="text-[10px] text-sidebar-foreground/75 leading-tight">
                  {data.level}
                </p>
              </div>
              <span className="text-[11px] font-bold tabular-nums text-sidebar-foreground/80">
                {data.percentage}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="relative h-1.5 rounded-full bg-sidebar-foreground/10 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-sidebar-primary"
                style={{ width: `${data.percentage}%` }}
              />
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="right" className="max-w-[220px] flex flex-col gap-1">
          <p className="text-xs font-medium">Nível de Treinamento da AI</p>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            A AI aprende com suas ações nas campanhas (escalar, pausar, ajustar orçamento). 
            Quanto mais ela aprende, melhores são as recomendações.
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
