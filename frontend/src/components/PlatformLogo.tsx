import { RiCodeSSlashLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

const PLATFORM_CONFIG = {
  yampi: { label: "Yampi", logo: "/platforms/yampi.webp" },
  zedy: { label: "Zedy", logo: "/platforms/zedy.webp" },
  kiwify: { label: "Kiwify", logo: "/platforms/kiwify.webp" },
  payt: { label: "PayT", logo: "/platforms/payt.webp" },
  api: { label: "API", logo: null },
} as const;

type Platform = keyof typeof PLATFORM_CONFIG;

const sizeMap = {
  sm: "size-5 rounded-[5px]",
  md: "size-6 rounded-md",
  lg: "size-9 rounded-lg",
  xl: "size-11 rounded-[10px]",
};

interface PlatformLogoProps {
  platform: Platform;
  size?: keyof typeof sizeMap;
  showLabel?: boolean;
}

export function PlatformLogo({ platform, size = "md", showLabel = true }: PlatformLogoProps) {
  const config = PLATFORM_CONFIG[platform];
  return (
    <span className="inline-flex items-center gap-2">
      {config.logo
        ? <img src={config.logo} alt={showLabel ? "" : config.label} className={cn(sizeMap[size], "shrink-0 object-contain")} />
        : <span aria-hidden className={cn(sizeMap[size], "inline-flex shrink-0 items-center justify-center bg-accent text-accent-foreground")}>
          <RiCodeSSlashLine className="size-1/2" />
        </span>}
      {showLabel && <span className="text-sm font-medium">{config.label}</span>}
    </span>
  );
}

export { PLATFORM_CONFIG, type Platform };
