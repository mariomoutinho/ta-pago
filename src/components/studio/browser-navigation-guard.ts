/** O nativo usa usePreventRemove; a travessia web possui implementação própria. */
export function installBrowserNavigationGuard(_dirty: () => boolean, _request: (action: () => void) => void) { return () => {}; }
