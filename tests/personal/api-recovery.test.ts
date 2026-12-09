import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('react-native',()=>({Platform:{OS:'web'}}));
vi.mock('../../src/features/personal/session-storage',()=>({readSession:vi.fn()}));
vi.mock('../../src/features/native/capacitor',()=>({isCapacitorAndroid:()=>false,nativeFetch:vi.fn(),nativeRequest:vi.fn()}));
import {api,ApiError} from '../../src/features/personal/api';
import {interruptPendingReads} from '../../shared/bounded-request';
const fetchMock=vi.fn();
beforeEach(()=>{fetchMock.mockReset();vi.stubGlobal('window',{location:{origin:'http://localhost:3003'}});vi.stubGlobal('fetch',fetchMock);});
afterEach(()=>{interruptPendingReads();vi.unstubAllGlobals();vi.useRealTimers();});
it('renova a leitura interrompida sem transformar retomada em erro de conexão',async()=>{
  fetchMock.mockResolvedValueOnce({status:200,json:()=>new Promise(()=>{})}).mockResolvedValueOnce(new Response('{"total":7}'));
  const result=api('/students/test/workout-calendar');
  interruptPendingReads();
  await expect(result).resolves.toEqual({total:7});expect(fetchMock).toHaveBeenCalledTimes(2);
});
it('cancelamento do consumidor não provoca outra requisição',async()=>{
  fetchMock.mockImplementation(()=>new Promise(()=>{}));const controller=new AbortController();
  const result=api('/students/test','GET',undefined,{signal:controller.signal}),failure=expect(result).rejects.toThrow('cancelada');
  controller.abort();await failure;expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('falha real de rede continua visível, sem repetição silenciosa',async()=>{
  fetchMock.mockRejectedValue(new Error('offline'));
  await expect(api('/students/test')).rejects.toThrow('Não foi possível acessar o servidor. Confira sua conexão e tente novamente. offline');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('resposta HTTP de erro mantém status e mensagem',async()=>{
  fetchMock.mockResolvedValue(new Response('{"error":"Indisponível"}',{status:503}));
  await expect(api('/students/test')).rejects.toMatchObject({status:503,message:'Indisponível'} satisfies Partial<ApiError>);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('retomadas repetidas não estendem o prazo de vinte segundos',async()=>{
  vi.useFakeTimers();fetchMock.mockImplementation(()=>new Promise(()=>{}));
  const result=api('/students/test'),failure=expect(result).rejects.toThrow('demorou demais');
  await vi.advanceTimersByTimeAsync(10000);interruptPendingReads();await vi.advanceTimersByTimeAsync(9000);interruptPendingReads();await vi.advanceTimersByTimeAsync(1001);
  await failure;expect(fetchMock).toHaveBeenCalledTimes(3);expect(vi.getTimerCount()).toBe(0);
});
it('retomada não repete nem cancela uma gravação',async()=>{
  let complete!:(value:Response)=>void;fetchMock.mockImplementation(()=>new Promise(resolve=>{complete=resolve;}));
  const result=api('/students/test','POST',{name:'Teste'});interruptPendingReads();complete(new Response('{"saved":true}'));
  await expect(result).resolves.toEqual({saved:true});expect(fetchMock).toHaveBeenCalledTimes(1);
});
