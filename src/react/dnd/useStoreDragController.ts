import { useContext } from 'react';
import { Context } from '../Provider.js';
import { DragContext } from './DragContext.js';

export function useStoreDragController() {
  const store = useContext(Context);
  const controller = useContext(DragContext);
  return controller?.usesStore(store) ? controller : null;
}
