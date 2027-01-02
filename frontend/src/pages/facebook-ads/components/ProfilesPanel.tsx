import { Panel } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { MetaProfile } from "@/hooks/useMetaProfiles";

interface ProfilesPanelProps {
  profiles: MetaProfile[];
  loading: boolean;
  failed: boolean;
  enabled: boolean;
  connecting: boolean;
  /** Quantas contas integradas vieram de cada perfil. */
  counts: Record<string, number>;
  onConnect: () => void;
  onChooseAccounts: (profile: MetaProfile) => void;
}

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
};

export function ProfilesPanel({ profiles, loading, failed, enabled, connecting, counts, onConnect, onChooseAccounts }: ProfilesPanelProps) {
  const message = failed ? "Não foi possível carregar os perfis. Atualize a página"
    : !enabled && !profiles.length ? "O login da Meta ainda não está configurado no servidor"
    : !profiles.length ? "Conecte seu perfil do Facebook para escolher as contas de anúncio" : null;

  return (
    <Panel title="Perfis conectados" meta={profiles.length ? String(profiles.length) : undefined}>
      {loading ? <div className="border-t p-4"><Skeleton className="h-10 w-full" /></div>
        : message ? <p className="border-t px-4 py-8 text-center text-sm text-muted-foreground">{message}</p>
        : (
          <ul className="divide-y border-t">
            {profiles.map((profile) => {
              const count = counts[profile.id] ?? 0;
              return (
                <li key={profile.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground">
                    {initials(profile.name)}
                  </span>
                  <div className="min-w-0 flex-1 leading-5">
                    <p className="truncate text-sm font-medium">{profile.name}</p>
                    {profile.expired
                      ? <p className="text-[13px] text-destructive">A autorização expirou</p>
                      : <p className="text-[13px] text-muted-foreground">
                        {count === 0 ? "Nenhuma conta integrada" : count === 1 ? "1 conta integrada" : `${count} contas integradas`}
                      </p>}
                  </div>
                  {profile.expired
                    ? <Button size="sm" disabled={connecting || !enabled} onClick={onConnect}>Reconectar</Button>
                    : <Button size="sm" variant="outline" onClick={() => onChooseAccounts(profile)}>Escolher contas</Button>}
                </li>
              );
            })}
          </ul>
        )}
    </Panel>
  );
}
