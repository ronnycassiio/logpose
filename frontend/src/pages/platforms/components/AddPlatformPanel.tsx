import { RiAddLine } from "@remixicon/react";
import { Panel } from "@/components/Panel";
import { PlatformLogo } from "@/components/PlatformLogo";
import { WEBHOOK_PLATFORMS, platformNames, type WebhookPlatform } from "@/utils/platforms";

export function AddPlatformPanel({ onSelect }: { onSelect: (platform: WebhookPlatform) => void }) {
  return (
    <Panel title="Escolha de onde vêm os pedidos">
      <ul className="grid gap-2 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {WEBHOOK_PLATFORMS.map((platform) => (
          <li key={platform}>
            <button type="button" onClick={() => onSelect(platform)}
              className="group flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring">
              <PlatformLogo platform={platform} size="md" showLabel={false} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{platformNames[platform]}</span>
              <RiAddLine aria-hidden className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
