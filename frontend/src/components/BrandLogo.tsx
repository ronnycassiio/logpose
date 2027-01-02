import { cn } from "@/lib/utils";

/** Logo da GPTracking: versão clara ou escura conforme o tema. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn("block", className)}>
      <img src="/gptracking-logo-light.svg" alt="GPTracking" width={937} height={175} className="block h-auto w-full dark:hidden" />
      <img src="/gptracking-logo-dark.svg" alt="GPTracking" width={913} height={170} className="hidden h-auto w-full dark:block" />
    </span>
  );
}
