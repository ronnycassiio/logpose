import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { RiEyeLine, RiEyeOffLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

type FieldProps = Omit<ComponentProps<"input">, "onChange" | "value"> & { label: string; value: string; onChange: (value: string) => void; hint?: string };

const box = "h-12 w-full rounded-lg border border-input bg-card px-4 text-base text-foreground outline-none transition-[border-color,box-shadow] duration-150 hover:border-[#6b82a3] focus:border-ring focus:ring-3 focus:ring-ring/25";

export function AuthField({ label, value, onChange, hint, children, className = "", ...input }: FieldProps & { children?: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} required className={`${box} ${className}`} {...input} />
        {children}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-2 text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function PasswordField(props: FieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? RiEyeOffLine : RiEyeLine;
  return (
    <AuthField {...props} type={visible ? "text" : "password"} className="pr-12">
      <button type="button" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} aria-pressed={visible} onClick={() => setVisible(!visible)}
        className="absolute right-1 top-1 flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        <Icon aria-hidden className="size-[18px]" />
      </button>
    </AuthField>
  );
}

export function AuthSubmit({ loading, label, loadingLabel, error }: { loading: boolean; label: string; loadingLabel: string; error: string }) {
  return <>
    {error && <p role="alert" className="text-sm leading-5 text-destructive">{error}</p>}
    <Button type="submit" disabled={loading} className="h-12 w-full rounded-lg text-base transition-[background-color,transform] duration-150 active:scale-[0.98]">{loading ? loadingLabel : label}</Button>
  </>;
}
