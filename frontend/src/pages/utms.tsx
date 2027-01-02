import { PageHeader } from "@/components/PageHeader";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UtmScriptSection } from "./utms-script";
import { buildUtmLink, META_UTM } from "@/utils/utm";

const organicFields = [
  { name: "utm_source", label: "Fonte", placeholder: "bio ou organico", required: true },
  { name: "utm_medium", label: "Meio", placeholder: "organic", required: true },
  { name: "utm_campaign", label: "Campanha", placeholder: "lancamento-janeiro", required: true },
  { name: "utm_content", label: "Conteúdo", placeholder: "link-da-bio", required: false },
  { name: "utm_term", label: "Termo", placeholder: "", required: false },
] as const;

export default function UtmsPage() {
  const [generated, setGenerated] = useState("");
  const [error, setError] = useState("");

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copiado");
    } catch {
      toast.error("Selecione o texto para copiar.");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fields = Object.fromEntries(organicFields.map(({ name }) => [name, String(data.get(name) ?? "").trim()]));
    try {
      if (organicFields.some(({ name, required }) => required && !fields[name])) {
        throw new Error("Preencha a fonte, o meio e a campanha.");
      }
      setGenerated(buildUtmLink(String(data.get("destination") ?? ""), fields));
      setError("");
    } catch (error) {
      setError(error instanceof TypeError ? "Informe uma URL completa, incluindo https://." : (error as Error).message);
      setGenerated("");
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
      <PageHeader title="UTMs" />
      <UtmScriptSection copy={(text) => void copy(text)} />
      <div className="grid items-start gap-3 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Meta Ads</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Cole estes parâmetros no campo de parâmetros de URL do anúncio. A Meta preenche os IDs da campanha, do conjunto e do anúncio.</p>
            <Textarea aria-label="Parâmetros de URL do Meta Ads" readOnly value={META_UTM} rows={4} className="break-all font-mono text-xs" />
            <Button type="button" onClick={() => void copy(META_UTM)}>Copiar parâmetros</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Link orgânico ou personalizado</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div className="grid gap-1.5">
                <Label htmlFor="destination">URL de destino</Label>
                <Input id="destination" name="destination" type="url" placeholder="https://sualoja.com.br/produto" required />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {organicFields.map(({ name, label, placeholder, required }) => (
                  <div key={name} className="grid gap-1.5">
                    <Label htmlFor={name}>{label}{required ? "" : " (opcional)"}</Label>
                    <Input id={name} name={name} placeholder={placeholder} required={required}
                      defaultValue={name === "utm_medium" ? "organic" : undefined} />
                  </div>
                ))}
              </div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit">Gerar link</Button>
            </form>
            {generated && <div className="mt-4 space-y-2">
              <Label htmlFor="utm-link">Link gerado</Label>
              <Textarea id="utm-link" readOnly value={generated} rows={3} className="break-all text-xs" />
              <Button type="button" variant="outline" onClick={() => void copy(generated)}>Copiar link</Button>
            </div>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
