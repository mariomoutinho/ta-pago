import { createContext, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { View } from 'react-native';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors, useDroppable, pointerWithin, closestCenter, type CollisionDetection } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useTheme } from '@/hooks/use-theme';
import { Fonts } from '@/constants/theme';
import { Label } from '../personal/ui';
import { reorderCatalog, type CatalogDragProps, type CatalogRowProps, type CatalogDropProps } from './catalog-drag.types';

const DragState = createContext<{ active: string[]; over: string; after: boolean; disabled: boolean; manual: boolean; keyboardMove: (id: string, step: number) => void }>({ active: [], over: '', after: false, disabled: false, manual: false, keyboardMove: () => {} });
export const useCatalogDragging = () => useContext(DragState).active.length > 0;
const collisions: CollisionDetection = args => {
  const pointer = pointerWithin(args);
  const folder = pointer.filter(hit => String(hit.id).startsWith('folder:'));
  return folder.length ? folder : pointer.length ? pointer : closestCenter({ ...args, droppableContainers: args.droppableContainers.filter(item => !String(item.id).startsWith('folder:')) });
};
export function CatalogDrag({ ids, labels, selected, disabled, manual, move, reorder, children }: CatalogDragProps) {
  const t = useTheme();
  const [active, setActive] = useState<string[]>([]), [over, setOver] = useState('');
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }));
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return <DndContext sensors={sensors} collisionDetection={collisions} onDragStart={({ active }) => {
    const id = String(active.id); setActive(selected.includes(id) ? ids.filter(id => selected.includes(id)) : [id]);
  }} onDragOver={({ over }) => setOver(String(over?.id ?? ''))} onDragCancel={() => { setActive([]); setOver(''); }} onDragEnd={event => {
    const moving = active, target = String(event.over?.id ?? ''); setActive([]); setOver('');
    if (disabled || !target) return;
    if (target.startsWith('folder:')) move(moving, target.slice(7) || null);
    else if (manual && !moving.includes(target)) reorder(reorderCatalog(ids, moving, target));
  }} accessibility={{ screenReaderInstructions: { draggable: 'Use Alt e seta para cima ou para baixo para reordenar. Enter abre Mover para pasta. Escape cancela um arraste.' }, announcements: {
    onDragStart: () => 'Arraste iniciado. Escape cancela.', onDragCancel: () => 'Arraste cancelado.',
    onDragOver: ({ over }) => over ? `Destino: ${String(over.id).startsWith('folder:') ? 'pasta' : labels[String(over.id)] ?? 'modelo'}.` : 'Fora de um destino.',
    onDragEnd: () => 'Arraste encerrado.',
  } }}>
    <DragState.Provider value={{ active, over, after: ids.indexOf(active[0]) < ids.indexOf(over), disabled, manual, keyboardMove: (id, step) => {
      if (disabled || !manual) return;
      const moving = selected.includes(id) ? ids.filter(item => selected.includes(item)) : [id];
      const indexes = moving.map(item => ids.indexOf(item));
      const target = ids[(step < 0 ? Math.min(...indexes) : Math.max(...indexes)) + step];
      if (target) reorder(reorderCatalog(ids, moving, target));
    } }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext>
    </DragState.Provider>
    {typeof document !== 'undefined' && createPortal(<DragOverlay dropAnimation={reduced ? null : { duration: 150, easing: 'ease-out' }}>
      {!!active.length && <div data-testid="catalog-drag-overlay" style={{ fontFamily: Fonts.sans, fontSize: 13, width: 280, maxWidth: '85vw', padding: 12, border: `1px solid ${t.accent}`, borderRadius: 14, background: t.background, color: t.text, boxShadow: `0 8px 24px ${t.brand}30`, pointerEvents: 'none' }}>
        {active.slice(0, 3).map(id => <div key={id} style={{ padding: 8, overflowWrap: 'anywhere', background: t.backgroundElement, borderRadius: 8, marginBottom: 4 }}>{labels[id]}</div>)}
        <strong>{active.length} {active.length === 1 ? 'treino' : 'treinos'}</strong>
      </div>}
    </DragOverlay>, document.body)}
  </DndContext>;
}
export function CatalogDragRow({ id, name, disabled, organize, children }: CatalogRowProps) {
  const t = useTheme(), state = useContext(DragState);
  const { setNodeRef, setActivatorNodeRef, attributes, listeners } = useSortable({ id, disabled });
  const insertion = state.manual && state.over === id && state.active.length > 0 && !state.active.includes(id);
  return <div ref={setNodeRef} data-testid={`catalog-row-${id}`} style={{ position: 'relative', opacity: state.active.includes(id) ? 0.45 : 1 }}>
    {insertion && <div data-testid="catalog-insertion-line" style={{ position: 'absolute', left: 0, right: 0, height: 2, background: t.accent, [state.after ? 'bottom' : 'top']: -7, zIndex: 1, pointerEvents: 'none' }} />}
    {children(<button {...attributes} {...listeners} ref={setActivatorNodeRef} disabled={disabled} data-studio-interactive="true" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" title="Alt e setas para ordenar; Enter para mover para pasta" aria-label={`Arrastar treino ${name}`} onClick={organize} onKeyDown={event => { if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) { event.preventDefault(); state.keyboardMove(id, event.key === 'ArrowUp' ? -1 : 1); } }} style={{ width: 44, height: 44, flexShrink: 0, border: 0, borderRadius: 8, fontSize: 22, background: 'transparent', color: t.textSecondary, cursor: 'grab', touchAction: 'none' }}>☰</button>)}
  </div>;
}
export function CatalogDropZone({ folderId, name, children, current = false }: CatalogDropProps) {
  const t = useTheme(), state = useContext(DragState);
  const { setNodeRef, isOver } = useDroppable({ id: `folder:${folderId ?? ''}`, disabled: current || state.disabled });
  return <div ref={setNodeRef} data-testid={`catalog-drop-${folderId ?? 'root'}`} style={{ position: 'relative', borderRadius: 16, outline: isOver ? `2px dashed ${t.accent}` : undefined, boxShadow: isOver ? `0 0 16px ${t.brand}25` : undefined }}>
    {children}
    {isOver && <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: 16, backgroundColor: t.accentSoft, paddingHorizontal: 18, justifyContent: 'center' }}>
      <Label bold>Solte aqui</Label><Label size={12}>Mover {state.active.length} {state.active.length === 1 ? 'treino' : 'treinos'} para {name}.</Label>
    </View>}
  </div>;
}
