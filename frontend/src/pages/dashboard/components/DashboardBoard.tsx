import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RiCloseLine, RiDragMove2Line } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { clampHeight, clampWidth, minimumWidth, moveWidget, rowPixels, tracks, widgetLabels, type Widget, type WidgetId } from "../dashboardLayout";

interface BoardProps {
  layout: Widget[];
  editing: boolean;
  metricsHidden: boolean;
  panels: Record<WidgetId, ReactNode>;
  onChange: (layout: Widget[]) => void;
}

export function DashboardBoard({ layout, editing, metricsHidden, panels, onChange }: BoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const [width, setWidth] = useState(0);
  const [moving, setMoving] = useState<{id:WidgetId; target:WidgetId | null; x:number; y:number} | null>(null);
  const gap = width < 480 ? 8 : 12;

  useEffect(() => {
    const element = board.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const compact = width > 0 && width < 480;
  const min = compact ? 24 : Math.max(minimumWidth, Math.ceil(128 / Math.max(width, 1) * tracks));
  const visible = layout.filter(widget => widget.visible);

  function update(id: WidgetId, changes: Partial<Widget>) {
    onChange(layoutRef.current.map(widget => widget.id === id ? { ...widget, ...changes } : widget));
  }

  function targetAt(x: number, y: number) {
    const tile = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-dashboard-widget]");
    return tile && board.current?.contains(tile) ? tile.dataset.dashboardWidget as WidgetId : null;
  }

  return (
    <div ref={board} className="relative grid min-w-0 grid-flow-row-dense" style={{
      gridTemplateColumns: `repeat(${tracks}, minmax(0, 1fr))`, gridAutoRows: `${rowPixels}px`, marginRight: -gap,
    }}>
      {visible.map((widget, index) => (
        <BoardTile key={widget.id} widget={widget} editing={editing} width={width} gap={gap} min={min}
          isMoving={moving?.id === widget.id} isTarget={moving?.target === widget.id && moving.id !== widget.id}
          onWidth={next => update(widget.id, { width: next })}
          onHeight={next => update(widget.id, { height: next })}
          onHide={() => update(widget.id, { visible: false })}
          onMove={(phase, x, y) => {
            const target = targetAt(x, y);
            if (phase === "move") setMoving({ id: widget.id, target, x, y });
            else {
              setMoving(null);
              if (phase === "drop" && target) onChange(moveWidget(layoutRef.current, widget.id, target));
            }
          }}
          onKeyboardMove={direction => {
            const target = visible[index + direction]?.id;
            if (target) onChange(moveWidget(layoutRef.current, widget.id, target));
          }}>
          {metricsHidden ? <div className="h-full rounded-md border bg-card px-4 py-3 text-card-foreground">
            <p data-dashboard-kpi-title className="text-sm font-medium">{widgetLabels[widget.id]}</p>
            <p data-dashboard-kpi-value className="mt-1 text-xl tracking-wider" aria-label="Valor oculto">****</p>
          </div> : panels[widget.id]}
        </BoardTile>
      ))}
      {moving && <div aria-hidden="true" className="pointer-events-none fixed z-50 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground shadow-lg"
        style={{ left: moving.x + 12, top: moving.y + 12 }}>{widgetLabels[moving.id]}</div>}
    </div>
  );
}

function BoardTile({ widget, editing, width, gap, min, isMoving, isTarget, onWidth, onHeight, onHide, onMove, onKeyboardMove, children }: {
  widget: Widget; editing: boolean; width: number; gap: number; min: number; isMoving: boolean; isTarget: boolean;
  onWidth: (value: number) => void; onHeight: (value: number) => void; onHide: () => void; children: ReactNode;
  onMove: (phase: "move" | "drop" | "cancel", x: number, y: number) => void;
  onKeyboardMove: (direction: -1 | 1) => void;
}) {
  const drag = useRef<{ origin: number; size: number; step: number } | null>(null);
  // No celular o funil precisa da linha inteira para as etapas não se sobreporem.
  const span = width < 480 && widget.id === "funnel" ? tracks : clampWidth(widget.width, Math.min(tracks, min));
  const height = clampHeight(widget.height, widget.id);
  const name = widgetLabels[widget.id];

  function resizeHandle(vertical: boolean) {
    const axis = vertical ? "altura" : "largura";
    const smaller = vertical ? "ArrowUp" : "ArrowLeft";
    const larger = vertical ? "ArrowDown" : "ArrowRight";
    const update = (size: number) => vertical ? onHeight(clampHeight(size, widget.id)) : onWidth(clampWidth(size, min));
    return (
      <button type="button" aria-label={`Ajustar ${axis} de ${name}`} title={`Arraste para ajustar a ${axis}`}
        className={`absolute z-10 flex touch-none items-center justify-center rounded hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-primary ${vertical
          ? "inset-x-8 bottom-0 h-4 cursor-ns-resize" : "inset-y-8 right-0 w-4 cursor-ew-resize"}`}
        onPointerDown={event => {
          if (event.button !== 0 || width === 0) return;
          drag.current = { origin: vertical ? event.clientY : event.clientX, size: vertical ? height : span,
            step: vertical ? rowPixels : (width + gap) / tracks };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (start && event.currentTarget.hasPointerCapture(event.pointerId)) {
            update(start.size + ((vertical ? event.clientY : event.clientX) - start.origin) / start.step);
          }
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={event => {
          if (event.key !== smaller && event.key !== larger) return;
          event.preventDefault();
          update((vertical ? height : span) + (event.key === larger ? 1 : -1));
        }}>
        <span aria-hidden="true" className={`rounded-full bg-primary ${vertical ? "h-0.5 w-8" : "h-7 w-0.5"}`} />
      </button>
    );
  }

  return (
    <section data-dashboard-widget={widget.id} aria-label={name} className={`@container relative min-h-0 min-w-0 ${isMoving ? "opacity-40" : ""}`}
      style={{ gridColumnEnd: `span ${width > 0 ? span : tracks}`, gridRowEnd: `span ${height + (editing ? 4 : 0)}`, paddingRight: gap, paddingBottom: gap, "--dashboard-chart-height": `${Math.max(96, height * rowPixels - 100)}px` } as CSSProperties}>
      <div className={`relative flex h-full min-h-0 min-w-0 flex-col rounded-md ${isTarget ? "outline-2 outline-primary" : ""}`}>
      {editing && <div className="flex shrink-0 items-center justify-between gap-1 rounded-t-md bg-muted px-1 pb-0.5">
        <Button size="icon-xs" variant="ghost" aria-label={`Arrastar ${name}`}
          title="Arraste para mover ou use as setas" className="touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={event => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onMove("move", event.clientX, event.clientY);
          }}
          onPointerMove={event => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) onMove("move", event.clientX, event.clientY);
          }}
          onPointerUp={event => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) onMove("drop", event.clientX, event.clientY);
          }}
          onLostPointerCapture={() => onMove("cancel", 0, 0)}
          onKeyDown={event => {
            if (event.key.startsWith("Arrow")) {
              event.preventDefault();
              onKeyboardMove(event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1);
            }
          }}><RiDragMove2Line /></Button>
        <Button size="icon-xs" variant="ghost" aria-label={`Ocultar ${name}`} onClick={onHide}><RiCloseLine /></Button>
      </div>}
        <div className="dashboard-tile-content min-h-0 flex-1 overflow-auto rounded-md [&>[data-slot=card]]:min-h-full">{children}</div>
        {editing && <>{resizeHandle(false)}{resizeHandle(true)}</>}
      </div>
    </section>
  );
}
