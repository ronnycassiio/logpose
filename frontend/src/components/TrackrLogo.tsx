import { cn } from "@/lib/utils";

export function TrackrLogo({ className }: { className?: string }) {
  return (
    <span className={cn("relative block", className)}>
      <img src="/trackr-logo.png" alt="TRACKR" className="block h-auto w-full" />
      <img src="/trackr-logo.png" alt="" aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-auto w-full brightness-0 invert [clip-path:inset(0_0_0_26%)] dark:block" />
    </span>
  );
}
