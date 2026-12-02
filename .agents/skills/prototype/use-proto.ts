// React adapter for proto-dock.js: re-renders the component when the option changes.
import { useSyncExternalStore } from 'react';
import type { Prototype } from './proto-dock';

export function useProto(proto: Prototype, optionId: string) {
  return useSyncExternalStore(
    proto.subscribe,
    () => proto.get(optionId),
    () => proto.getDefault(optionId),
  );
}
