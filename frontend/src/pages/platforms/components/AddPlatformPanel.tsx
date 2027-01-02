import { RiAddLine } from "@remixicon/react";
import { Panel } from "@/components/Panel";
import { PlatformLogo } from "@/components/PlatformLogo";
import { WEBHOOK_PLATFORMS, platformDescriptions, platformNames, type WebhookPlatform } from "@/utils/platforms";

export function AddPlatformPanel({ first, onSelect }: { first: boolean; onSelect: (platform: WebhookPlatform) => void }) {
  return (
    <Panel title={first ? "Escolha de onde vêm os pedidos" : "Conectar mais uma loja"}>
      <ul className="grid gap-2 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {WEBHOOK_PLATFORMS.map((platform) => (
          <li key={platform}>
            <button type="button" onClick={() => onSelect(platform)}
              className="group flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-ring">
              <PlatformLogo platform={platform} size="lg" showLabel={false} />
              <span className="min-w-0 flex-1 leading-5">
                <span className="block truncate text-sm font-medium">{platformNames[platform]}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{platformDescriptions[platform]}</span>
              </span>
              <RiAddLine aria-hidden className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
