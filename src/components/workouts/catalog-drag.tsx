import { View } from 'react-native';
import { Button } from '../personal/ui';
import type { CatalogDragProps, CatalogRowProps, CatalogDropProps } from './catalog-drag.types';
export const useCatalogDragging = () => false;
export function CatalogDrag({ children }: CatalogDragProps) { return <View style={{ gap: 24 }}>{children}</View>; }
export function CatalogDragRow({ name, disabled, organize, children }: CatalogRowProps) {
  return <View>{children(<Button variant="secondary" disabled={disabled} label={`Organizar treino ${name}`} onPress={organize}>☰</Button>)}</View>;
}
export function CatalogDropZone({ children }: CatalogDropProps) { return <View>{children}</View>; }
