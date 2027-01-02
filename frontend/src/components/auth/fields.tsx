import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { RiArrowRightLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";

type FieldProps = Omit<ComponentProps<"input">, "onChange" | "value"> & { label: string; value: string; onChange: (value: string) => void };

/** Os campos formam um bloco só: cada linha traz o rótulo em cima e o que foi digitado embaixo. */
export function AuthGroup({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.12] bg-[#111a2e]">{children}</div>;
}

export function AuthField({ label, value, onChange, children, ...input }: FieldProps & { children?: ReactNode }) {
  const id = useId();
  return (
    <div className="group/field relative first:rounded-t-[15px] last:rounded-b-[15px] transition-[background-color,box-shadow] duration-150 hover:bg-white/[0.02] has-[input:focus]:bg-white/[0.04] has-[input:focus]:shadow-[inset_0_0_0_1.5px_#6f9df5]">
      <label htmlFor={id} className="pointer-events-none absolute left-5 top-3 text-[13px] leading-5 text-[#8fa3c2] transition-colors duration-150 group-has-[input:focus]/field:text-[#a9c6ff]">{label}</label>
      <input id={id} value={value} onChange={(event) => onChange(event.target.value)} required
        className={`h-[72px] w-full rounded-[inherit] bg-transparent pb-1 pl-5 pt-7 text-base text-[#eef3fb] caret-[#a9c6ff] outline-none ${children ? "pr-16" : "pr-5"}`} {...input} />
      {children}
    </div>
  );
}

export function PasswordField(props: FieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? RiEyeOffLine : RiEyeLine;
  return (
    <AuthField {...props} type={visible ? "text" : "password"}>
      <button type="button" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} aria-pressed={visible} onClick={() => setVisible(!visible)}
        className="absolute right-3 top-4 flex size-10 items-center justify-center rounded-lg text-[#8fa3c2] transition-colors hover:text-[#eef3fb] focus-visible:outline-2 focus-visible:outline-[#6f9df5]">
        <Icon aria-hidden className="size-[18px]" />
      </button>
    </AuthField>
  );
}

export function AuthSubmit({ loading, label, loadingLabel, error }: { loading: boolean; label: string; loadingLabel: string; error: string }) {
  return <>
    {error && <p role="alert" className="auth-rise px-5 text-sm leading-5 text-[#ff9aa8]">{error}</p>}
    <button type="submit" disabled={loading}
      className="group flex h-14 w-full items-center justify-between rounded-2xl bg-[#2b66d9] px-5 text-base font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#3a75e8] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a9c6ff] disabled:opacity-70">
      {loading ? loadingLabel : label}
      <RiArrowRightLine aria-hidden className={`size-5 transition-transform duration-150 ${loading ? "translate-x-1 opacity-50" : "group-hover:translate-x-1"}`} />
    </button>
  </>;
}
