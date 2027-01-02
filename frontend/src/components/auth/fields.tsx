import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { RiArrowRightLine, RiEyeLine, RiEyeOffLine } from "@remixicon/react";

type FieldProps = Omit<ComponentProps<"input">, "onChange" | "value"> & { label: string; value: string; onChange: (value: string) => void; hint?: string };

const box = "h-14 w-full rounded-2xl border border-transparent bg-[#eff3f9] px-4 text-base text-[#14233a] outline-none transition-[background-color,border-color,box-shadow] duration-150 hover:bg-[#e8eef7] focus:border-[#215ab3] focus:bg-white focus:ring-4 focus:ring-[#215ab3]/15";

export function AuthField({ label, value, onChange, hint, children, className = "", ...input }: FieldProps & { children?: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-[#334862]">{label}</label>
      <div className="relative">
        <input id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} required className={`${box} ${className}`} {...input} />
        {children}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-2 text-[13px] text-[#506481]">{hint}</p>}
    </div>
  );
}

export function PasswordField(props: FieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? RiEyeOffLine : RiEyeLine;
  return (
    <AuthField {...props} type={visible ? "text" : "password"} className="pr-14">
      <button type="button" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} aria-pressed={visible} onClick={() => setVisible(!visible)}
        className="absolute right-2 top-2 flex size-10 items-center justify-center rounded-xl text-[#506481] transition-colors hover:text-[#14233a] focus-visible:outline-2 focus-visible:outline-[#215ab3]">
        <Icon aria-hidden className="size-[18px]" />
      </button>
    </AuthField>
  );
}

export function AuthSubmit({ loading, label, loadingLabel, error }: { loading: boolean; label: string; loadingLabel: string; error: string }) {
  return <>
    {error && <p role="alert" className="rounded-xl bg-[#fdeef1] px-4 py-3 text-sm leading-5 text-[#a32240]">{error}</p>}
    <button type="submit" disabled={loading}
      className="group mt-1 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#215ab3] text-base font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1a4b98] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#215ab3] disabled:opacity-70">
      {loading ? loadingLabel : label}
      {!loading && <RiArrowRightLine aria-hidden className="size-[18px] transition-transform duration-150 group-hover:translate-x-0.5" />}
    </button>
  </>;
}
