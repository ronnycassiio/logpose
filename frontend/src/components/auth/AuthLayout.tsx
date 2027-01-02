import { useSyncExternalStore, type ReactNode } from "react";
import { SalesStream } from "./SalesStream";

const wide = window.matchMedia("(min-width: 1024px)");
const watchWide = (notify: () => void) => {
  wide.addEventListener("change", notify);
  return () => wide.removeEventListener("change", notify);
};

/** Entrada da plataforma: o fluxo dos cliques segue até o formulário, tudo no mesmo ambiente. */
export function AuthLayout({ title, description, busy, children }: { title: string; description: string; busy?: boolean; children: ReactNode }) {
  const isWide = useSyncExternalStore(watchWide, () => wide.matches);
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#0b1120] text-[#eef3fb] lg:grid lg:grid-cols-[minmax(0,1fr)_33rem] 2xl:grid-cols-[minmax(0,1fr)_42rem]">
      <section className="relative h-[40dvh] max-h-96 min-h-64 shrink-0 lg:sticky lg:top-0 lg:h-dvh lg:max-h-none">
        <SalesStream busy={busy} tall={isWide ? 0.86 : 0.8} />
        <img src="/gptracking-logo-dark.svg" alt="GPTracking" width={913} height={170} className="absolute left-6 top-6 h-auto w-40 lg:left-12 lg:top-12 lg:w-44" />
        <p className="absolute bottom-12 left-12 hidden text-[22px] leading-8 lg:block">Veja de qual anúncio veio cada venda</p>
      </section>

      <main className="auth-form relative flex flex-1 flex-col px-6 pb-10 pt-4 sm:items-center lg:justify-center lg:py-12 lg:pl-10 lg:pr-20">
        <div className="auth-stagger w-full max-w-[26rem]">
          <h1 className="text-[28px] font-medium leading-9 tracking-[-0.01em] lg:text-[34px] lg:leading-[42px]">{title}</h1>
          <p className="mt-2 text-[15px] leading-6 text-[#9fb1cc]">{description}</p>
          <div className="mt-7 lg:mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
