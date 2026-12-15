import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// False during server render and hydration, true afterwards; for DOM-only work like slide layout.
const useIsClient = () => useSyncExternalStore(subscribe, () => true, () => false);

export default useIsClient;
