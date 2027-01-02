import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Espaçamento padrão de todas as páginas, igual ao do dashboard. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6", className)}>{children}</div>;
}

/** Linha de título da página: nome à esquerda, ações à direita, direto sobre o fundo. */
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <header className="flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-2 text-foreground">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <h1 className="text-lg font-semibold">{title}</h1>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
