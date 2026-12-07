import type { ReactNode } from 'react';
export type CatalogDragProps = {
  ids: string[]; labels: Record<string, string>; selected: string[]; disabled: boolean; manual: boolean;
  move: (ids: string[], folderId: string | null) => void; reorder: (ids: string[]) => void; children: ReactNode;
};
export type CatalogRowProps = { id: string; name: string; disabled: boolean; organize: () => void; children: (handle: ReactNode) => ReactNode };
export type CatalogDropProps = { folderId: string | null; name: string; children: ReactNode; current?: boolean };

export function reorderCatalog(ids: string[], moving: string[], target: string) {
  if (moving.includes(target)) return ids;
  const rest = ids.filter(id => !moving.includes(id));
  const after = ids.indexOf(moving[0]) < ids.indexOf(target);
  const at = rest.indexOf(target) + (after ? 1 : 0);
  rest.splice(at, 0, ...ids.filter(id => moving.includes(id)));
  return rest;
}
