import { Button } from "@/components/ui/button";
import { widgetLabels, type Widget } from "../dashboardLayout";

export function DashboardEditor({ draft, onChange, onCancel, onSave, onReset, showCart, onToggleCart }: {
  draft: Widget[];
  onChange: (layout: Widget[]) => void;
  onCancel: () => void;
  onSave: () => void;
  onReset: () => void;
  showCart: boolean;
  onToggleCart: () => void;
}) {
  const hidden = draft.filter(widget => !widget.visible);
  return (
    <section id="dashboard-editor" aria-label="Editar visual" className="grid gap-2 rounded-md bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">Arraste pelo ícone para mover. Puxe a lateral para ajustar a largura e a parte de baixo para ajustar a altura.</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={onReset}>Restaurar padrão</Button>
          <Button size="sm" variant="outline" onClick={onCancel}>Cancelar</Button>
          <Button size="sm" onClick={onSave} disabled={hidden.length === draft.length}>Salvar visual</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2"><input type="checkbox" checked={showCart} onChange={onToggleCart} /> Mostrar adição ao carrinho no funil</label>
        {hidden.length > 0 && <label className="flex items-center gap-2">
          Adicionar ao painel
          <select value="" onChange={event => {
            const id = event.target.value;
            onChange(draft.map(widget => widget.id === id ? { ...widget, visible: true } : widget));
          }} className="h-8 max-w-50 rounded-md bg-background px-2">
            <option value="">Escolher um cartão</option>
            {hidden.map(widget => <option key={widget.id} value={widget.id}>{widgetLabels[widget.id]}</option>)}
          </select>
        </label>}
      </div>
    </section>
  );
}
