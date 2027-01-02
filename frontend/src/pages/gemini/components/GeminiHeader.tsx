import { PageHeader } from "@/components/PageHeader";
import { RiAddCircleLine, RiFileTextLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface GeminiHeaderProps {
  onAddAccount: () => void;
  onOpenInstructions: () => void;
}

export function GeminiHeader({ onAddAccount, onOpenInstructions }: GeminiHeaderProps) {
  return (
    <PageHeader title="Gemini API" description="Chaves usadas pelo assistente">
      <Button variant="outline" onClick={onOpenInstructions} className="gap-1.5 h-9">
        <RiFileTextLine className="size-4" />
        Instruções
      </Button>
      <Button onClick={onAddAccount} className="gap-1.5 h-9">
        <RiAddCircleLine className="size-4" />
        Adicionar Chave
      </Button>
    </PageHeader>
  );
}
