import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({interrupt:vi.fn(),removeState:vi.fn(),removeNative:vi.fn(),state:undefined as undefined|((state:string)=>void),native:undefined as undefined|(()=>void)}));
vi.mock('react-native',()=>({AppState:{addEventListener:(_event:string,callback:(state:string)=>void)=>{mocks.state=callback;return {remove:mocks.removeState};}}}));
vi.mock('../../src/features/native/capacitor',()=>({isCapacitor:()=>true,nativeRecovery:(callback:()=>void)=>{mocks.native=callback;return mocks.removeNative;}}));
vi.mock('../../shared/bounded-request',()=>({interruptPendingReads:mocks.interrupt}));
import {onAppRecovery} from '../../src/features/personal/app-recovery';
const dispose:(()=>void)[]=[];
let browser:EventTarget,documentTarget:EventTarget&{visibilityState:string};
beforeEach(()=>{vi.useFakeTimers();vi.clearAllMocks();browser=new EventTarget();documentTarget=Object.assign(new EventTarget(),{visibilityState:'visible'});vi.stubGlobal('window',browser);vi.stubGlobal('document',documentTarget);});
afterEach(()=>{dispose.splice(0).forEach(remove=>remove());vi.unstubAllGlobals();vi.useRealTimers();});
it('agrupa foco, visibilidade, rede e eventos nativos em uma recuperação para todos',async()=>{
  const callbacks=[vi.fn(),vi.fn(),vi.fn()];callbacks.forEach(callback=>dispose.push(onAppRecovery(callback)));
  browser.dispatchEvent(new Event('focus'));browser.dispatchEvent(new Event('pageshow'));browser.dispatchEvent(new Event('online'));documentTarget.dispatchEvent(new Event('visibilitychange'));mocks.state?.('active');mocks.native?.();
  expect(mocks.interrupt).not.toHaveBeenCalled();await vi.advanceTimersByTimeAsync(101);
  expect(mocks.interrupt).toHaveBeenCalledTimes(1);callbacks.forEach(callback=>expect(callback).toHaveBeenCalledTimes(1));
  expect(mocks.interrupt.mock.invocationCallOrder[0]).toBeLessThan(callbacks[0].mock.invocationCallOrder[0]);
});
it('remove só a assinatura encerrada e preserva as demais',async()=>{
  const first=vi.fn(),second=vi.fn(),remove=onAppRecovery(first);dispose.push(onAppRecovery(second));remove();
  browser.dispatchEvent(new Event('focus'));await vi.advanceTimersByTimeAsync(101);
  expect(first).not.toHaveBeenCalled();expect(second).toHaveBeenCalledTimes(1);expect(mocks.removeState).not.toHaveBeenCalled();
});
it('encerra listeners e recuperação pendente ao remover o último consumidor',async()=>{
  const callback=vi.fn(),remove=onAppRecovery(callback);browser.dispatchEvent(new Event('focus'));remove();
  browser.dispatchEvent(new Event('online'));await vi.advanceTimersByTimeAsync(101);
  expect(callback).not.toHaveBeenCalled();expect(mocks.interrupt).not.toHaveBeenCalled();expect(mocks.removeState).toHaveBeenCalledTimes(1);expect(mocks.removeNative).toHaveBeenCalledTimes(1);
});
