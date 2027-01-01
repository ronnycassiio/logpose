import { cn } from "@/lib/utils";

const logoSource = "/trackr-logo.png";
const wordmarkClip = "[clip-path:inset(0_0_0_26%)]";

export function TrackrLogo({ className }: { className?: string }) {
  return (
    <span className={cn("relative block", className)}>
      <img src={logoSource} alt="TRACKR" width={960} height={176}
        className={cn("block h-auto w-full", wordmarkClip)} />
      <span aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#08766c] [clip-path:inset(0_74%_0_0)] dark:bg-[#9be6d7]"
        style={{ maskImage: `url(${logoSource})`, maskSize: "100% 100%" }} />
      <img src={logoSource} alt="" aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0 hidden h-auto w-full brightness-0 invert dark:block", wordmarkClip)} />
    </span>
  );
}
