import { RiCheckLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

const STEPS = ["Conta", "Campanha", "Conjunto", "Anúncios", "Revisão"];

interface StepperNavProps {
  currentStep: number;
  /** O passo mais alto que o usuário já pode acessar */
  maxReachedStep: number;
  onStepClick: (step: number) => void;
}

export function StepperNav({ currentStep, maxReachedStep, onStepClick }: StepperNavProps) {
  return (
    <nav aria-label="Passos da campanha" className="rounded-lg border bg-card px-2">
      <ol className="flex">
        {STEPS.map((label, index) => {
          const active = index === currentStep;
          return <li key={label} className="flex-1">
            <button type="button" aria-current={active ? "step" : undefined} disabled={index > maxReachedStep} onClick={() => onStepClick(index)}
              className={cn("flex h-12 w-full items-center justify-center gap-2 border-b-2 border-transparent text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                active ? "border-primary font-medium text-foreground" : "text-muted-foreground enabled:hover:text-foreground disabled:opacity-50")}>
              {index < currentStep ? <RiCheckLine aria-hidden className="size-4 text-primary" /> : <span className="tabular-nums">{index + 1}</span>}
              <span className={active ? "" : "max-sm:hidden"}>{label}</span>
            </button>
          </li>;
        })}
      </ol>
    </nav>
  );
}
