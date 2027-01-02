import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";

interface ProductsHeaderProps {
  onAddProduct: () => void;
}

export function ProductsHeader({ onAddProduct }: ProductsHeaderProps) {
  return (
    <PageHeader title="Produtos">
      <Button onClick={onAddProduct} className="gap-1.5 h-8">
        Novo produto
      </Button>
    </PageHeader>
  );
}
