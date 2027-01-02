import { useSyncExternalStore, type ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { SalesRoutes } from "./SalesRoutes";

const wide = window.matchMedia("(min-width: 1024px)");
const watchWide = (notify: () => void) => {
  wide.addEventListener("change", notify);
  return () => wide.removeEventListener("change", notify);
};

/** Entrada da plataforma: as rotas das vendas de um lado, o formulário do outro. */
export function AuthLayout({ title, description, busy, children }: { title: string; description: string; busy?: boolean; children: ReactNode }) {
  const compact = !useSyncExternalStore(watchWide, () => wide.matches);
  return (
    <div className="dark grid min-h-dvh bg-[#0f1626] text-foreground max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_30rem] 2xl:grid-cols-[minmax(0,1fr)_36rem]">
      <section className="relative h-52 overflow-hidden sm:h-72 lg:sticky lg:top-0 lg:h-dvh">
        <SalesRoutes busy={busy} compact={compact} />
        <div className="relative p-6 lg:p-12">
          <BrandLogo className="w-44 lg:w-52" />
          <p className="mt-12 hidden text-[44px] font-medium leading-[1.1] tracking-[-0.02em] lg:block xl:text-[56px]">
            Veja de qual anúncio<br />veio cada venda
          </p>
        </div>
      </section>

      <main className="flex flex-col bg-background px-6 py-8 max-lg:rounded-t-2xl sm:px-12 lg:px-14">
        <div className="auth-stagger mx-auto mb-auto w-full max-w-sm lg:mt-auto">
          <h1 className="text-[28px] font-medium leading-9">{title}</h1>
          <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
        <a href="https://ilumin.app" target="_blank" rel="noopener noreferrer"
          className="mx-auto mt-10 rounded text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Powered by Ilumin</a>
      </main>
    </div>
  );
}
