import { Button } from "@/components/ui/button";

interface ProductsHeaderProps {
  onAddProduct: () => void;
}

export function ProductsHeader({ onAddProduct }: ProductsHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-xl font-semibold tracking-tight">Produtos</h1>
      <Button onClick={onAddProduct} className="gap-1.5 h-9">
        Novo Produto
      </Button>
    </div>
  );
}
