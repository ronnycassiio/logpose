import type { ReactNode } from "react";

export function SettingRow({ id, title, text, children }: { id?: string; title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 px-4 py-4">
      <div>
        {id ? <label htmlFor={id} className="text-sm font-medium">{title}</label> : <p className="text-sm font-medium">{title}</p>}
        <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
