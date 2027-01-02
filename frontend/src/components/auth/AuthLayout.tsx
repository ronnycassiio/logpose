import { useSyncExternalStore, type ReactNode } from "react";
import { SalesStream } from "./SalesStream";

const wide = window.matchMedia("(min-width: 1024px)");
const watchWide = (notify: () => void) => {
  wide.addEventListener("change", notify);
  return () => wide.removeEventListener("change", notify);
};

/** Entrada da plataforma: o fluxo dos cliques ao fundo e o formulário em uma folha clara por cima. */
export function AuthLayout({ title, description, busy, children }: { title: string; description: string; busy?: boolean; children: ReactNode }) {
  const isWide = useSyncExternalStore(watchWide, () => wide.matches);
  return (
    <div className="flex min-h-dvh flex-col bg-[#0b1120] text-white lg:grid lg:grid-cols-[minmax(0,1fr)_32rem] lg:p-3 2xl:grid-cols-[minmax(0,1fr)_38rem]">
      <section className="relative h-[42dvh] max-h-96 min-h-64 shrink-0 overflow-hidden lg:sticky lg:top-0 lg:-my-3 lg:-ml-3 lg:-mr-5 lg:h-dvh lg:max-h-none">
        <SalesStream busy={busy} tall={isWide ? 0.86 : 0.8} />
        <img src="/gptracking-logo-dark.svg" alt="GPTracking" width={913} height={170} className="absolute left-6 top-6 h-auto w-40 lg:left-12 lg:top-12 lg:w-44" />
        <p className="absolute bottom-12 left-6 text-[15px] leading-6 text-[#c3d0e4] lg:left-12 lg:text-[22px] lg:leading-8 lg:text-white">Veja de qual anúncio veio cada venda</p>
      </section>

      <main className="auth-sheet relative z-10 -mt-7 flex flex-1 flex-col rounded-t-[28px] bg-white px-6 pb-10 pt-9 text-[#14233a] sm:items-center lg:mt-0 lg:justify-center lg:rounded-[20px] lg:px-16 lg:py-12">
        <div className="auth-stagger w-full max-w-[25rem]">
          <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.01em] lg:text-[32px] lg:leading-10">{title}</h1>
          <p className="mt-1.5 text-[15px] leading-6 text-[#506481]">{description}</p>
          <div className="mt-7 lg:mt-9">{children}</div>
        </div>
      </main>
    </div>
  );
}
