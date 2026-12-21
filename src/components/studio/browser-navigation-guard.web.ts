let activePop: ((event: PopStateEvent) => void) | undefined;
// O evento no alvo Window precisa ser observado antes dos listeners do roteador.
if (typeof window !== 'undefined') window.addEventListener('popstate', event => activePop?.(event), true);

/** Protege travessias do histórico antes de o Expo reconstruir a pilha na web.
 * Mantém os IDs/URLs do roteador; acrescenta somente a posição da entrada.
 * A travessia bloqueada é revertida sem criar entradas e repetida após aprovação.
 */
export function installBrowserNavigationGuard(dirty: () => boolean, request: (action: () => void) => void) {
  const history = window.history, key = '__tapagoNavigationPosition';
  const push = history.pushState, replace = history.replaceState;
  let position = Number(history.state?.[key]) || 0, restoring = false, approved = false;
  const state = (data: unknown, at: number) => ({ ...(data && typeof data === 'object' ? data : {}), [key]: at });
  replace.call(history, state(history.state, position), '', window.location.href);
  const pushEntry: History['pushState'] = function (data, title, url) { push.call(history, state(data, position + 1), title, url); position++; };
  const replaceEntry: History['replaceState'] = function (data, title, url) { replace.call(history, state(data, position), title, url); };
  history.pushState = pushEntry; history.replaceState = replaceEntry;
  let continuation: (() => void) | undefined;
  const pop = (event: PopStateEvent) => {
    const destination = typeof event.state?.[key] === 'number' ? event.state[key] as number : position - 1;
    if (restoring) {
      event.stopImmediatePropagation(); restoring = false;
      const action = continuation; continuation = undefined;
      if (action) request(action);
      return;
    }
    if (approved || !dirty()) { approved = false; position = destination; return; }
    const delta = destination - position;
    if (!delta) return;
    event.stopImmediatePropagation(); restoring = true;
    continuation = () => { approved = true; history.go(delta); };
    history.go(-delta);
  };
  activePop = pop;
  return () => {
    if (activePop === pop) activePop = undefined;
    if (history.pushState === pushEntry) history.pushState = push;
    if (history.replaceState === replaceEntry) history.replaceState = replace;
  };
}
