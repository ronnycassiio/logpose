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
                <p className="text-xs font-semibold text-sidebar-foreground leading-tight">
                  GPTracking AI
                </p>
                <p className="text-xs text-sidebar-foreground/75 leading-tight">
                  {data.level}
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-sidebar-foreground/80">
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
        <TooltipContent side="right" sideOffset={8} className="flex max-w-64 flex-col items-start gap-1 p-3">
          <p className="text-[13px] font-medium">Quanto a IA já aprendeu</p>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Ela aprende quando você escala, pausa ou ajusta o orçamento das campanhas.
            Quanto mais ações, melhores as recomendações.
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
