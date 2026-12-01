import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {createServer,type Server} from 'node:http';
import {mkdirSync,readFileSync} from 'node:fs';
import {validWorkoutJpeg} from '../../../shared/workout-photo';

const origin='http://127.0.0.1:3226';
let server:Server;
test.use({launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--use-fake-device-for-media-stream']},permissions:['camera']});
test.beforeAll(async()=>{
  const bundled=await build({stdin:{contents:"import {selectSessionPhoto} from './src/features/personal/session-photo.web'; window.selectPhoto=selectSessionPhoto;",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',platform:'browser',plugins:[{
    name:'file-pickers',setup(builder){
      builder.onResolve({filter:/^expo-(image|document)-picker$/},args=>({path:args.path,namespace:'picker'}));
      builder.onLoad({filter:/.*/,namespace:'picker'},args=>({contents:args.path==='expo-image-picker'
        ? 'export async function launchCameraAsync(){window.nativeCapture=true;return window.nativeResult ?? {canceled:true};}'
        : 'export async function getDocumentAsync(){window.galleryOpened=true;return {canceled:true};}'}));
    },
  }]});
  const csp=readFileSync('backend-php/public/.htaccess','utf8').match(/Content-Security-Policy "([^"]+)"/)![1];
  server=createServer((req,res)=>{
    res.setHeader('Content-Security-Policy',csp);
    if(req.url==='/camera.js'){res.setHeader('Content-Type','text/javascript');res.end(bundled.outputFiles[0].text);return;}
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(`<button id="camera">Usar câmera</button><button id="gallery">Adicionar foto</button><p id="state"></p><script src="/camera.js"></script><script>
      async function choose(camera){document.querySelector('#state').textContent='aguardando';try{window.photo=await window.selectPhoto(camera);document.querySelector('#state').textContent=window.photo?'selecionada':'cancelada';}catch(e){document.querySelector('#state').textContent=e.message;}}
      document.querySelector('#camera').onclick=()=>choose(true);document.querySelector('#gallery').onclick=()=>choose(false);
    </script>`);
  }).listen(3226,'127.0.0.1');
  await new Promise<void>(resolve=>server.on('listening',resolve));mkdirSync('data/browser-camera-review',{recursive:true});
});
test.afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));});
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    Object.assign(window,{cameraTracks:[],cameraRequests:[]});
    navigator.mediaDevices.getUserMedia=async constraints=>{
      (window as any).cameraRequests.push(constraints);
      const stream=await original(constraints);(window as any).cameraTracks.push(...stream.getTracks());return stream;
    };
  });
  await page.goto(origin);
});
for(const theme of ['dark','light'])test(`captura real da câmera virtual, miniatura e encerramento — ${theme}`,async({page})=>{
  await page.setViewportSize({width:393,height:852});await page.evaluate(theme=>document.documentElement.style.colorScheme=theme,theme);
  let files=0;page.on('filechooser',()=>files++);
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Câmera do treino'});await expect(dialog).toBeVisible();
  await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();
  await page.screenshot({path:`data/browser-camera-review/${theme}.png`});
  await page.getByRole('button',{name:'Trocar câmera',exact:true}).click();await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Fotografar',exact:true}).click();await expect(page.locator('#state')).toHaveText('selecionada');await expect(dialog).toHaveCount(0);
  const output=await page.evaluate(async()=>{
    const state=window as any,photo=state.photo,image=new Image(),thumb=new Image();image.src=photo.image;thumb.src=photo.thumbnail;await Promise.all([image.decode(),thumb.decode()]);
    return {length:photo.image.length,jpeg:photo.image.startsWith('data:image/jpeg;base64,'),width:image.width,height:image.height,thumbnail:[thumb.width,thumb.height],stopped:state.cameraTracks.every((t:MediaStreamTrack)=>t.readyState==='ended'),audio:state.cameraRequests.map((r:MediaStreamConstraints)=>r.audio),facing:state.cameraRequests.map((r:any)=>r.video.facingMode.ideal),id:photo.requestId};
  });
  expect(output.jpeg).toBe(true);expect(output.length).toBeLessThanOrEqual(350000);expect(Math.max(output.width,output.height)).toBeLessThanOrEqual(1280);expect(output.thumbnail).toEqual([128,128]);expect(output.stopped).toBe(true);expect(output.audio).toEqual([false,false]);expect(output.facing).toEqual(['environment','user']);expect(output.id).toMatch(/^photo:/);expect(files).toBe(0);
  await expect(page.getByRole('button',{name:'Usar câmera',exact:true})).toBeFocused();
});
for(const method of ['Cancelar','Escape','fora'])test(`cancelar por ${method} encerra câmera sem selecionar foto`,async({page})=>{
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();
  if(method==='Escape')await page.keyboard.press('Escape');else if(method==='fora')await page.mouse.click(2,2);else await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(page.locator('#state')).toHaveText('cancelada');expect(await page.evaluate(()=>(window as any).cameraTracks.every((t:MediaStreamTrack)=>t.readyState==='ended'))).toBe(true);
});
for(const name of ['NotAllowedError','NotFoundError','NotReadableError'])test(`erro ${name} apresenta orientação sem abrir galeria`,async({page})=>{
  await page.evaluate(name=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('teste',name);};},name);
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('status')).toContainText(name==='NotAllowedError'?'Permita o acesso':name==='NotFoundError'?'Nenhuma câmera':'A câmera selecionada');await expect(page.getByRole('dialog')).toBeVisible();await expect(page.getByRole('button',{name:'Escolher fotografia',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>(window as any).galleryOpened)).toBeUndefined();
  await page.getByRole('button',{name:'Escolher fotografia',exact:true}).click();await expect(page.locator('#state')).toHaveText('cancelada');expect(await page.evaluate(()=>(window as any).galleryOpened)).toBe(true);await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('webcam incompatível com preferências móveis tenta vídeo simples sem áudio',async({page})=>{
  await page.evaluate(()=>{
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);let count=0;
    navigator.mediaDevices.getUserMedia=async constraints=>{if(count++===0)throw new DOMException('driver','NotReadableError');return original(constraints);};
  });
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();expect(await page.evaluate(()=>(window as any).cameraRequests)).toEqual([{audio:false,video:true}]);await page.getByRole('button',{name:'Fotografar',exact:true}).click();await expect(page.locator('#state')).toHaveText('selecionada');
});
test('câmera virtual indisponível permite selecionar webcam física e lembra a escolha',async({page})=>{
  await page.addInitScript(()=>{
    const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.enumerateDevices=async()=>[
      {kind:'videoinput',deviceId:'virtual',label:'OBS Virtual Camera',groupId:'',toJSON(){return {};}} as MediaDeviceInfo,
      {kind:'videoinput',deviceId:'physical',label:'PC Camera',groupId:'',toJSON(){return {};}} as MediaDeviceInfo,
    ];
    navigator.mediaDevices.getUserMedia=async constraints=>{
      const video=constraints?.video as MediaTrackConstraints,device=(video?.deviceId as ConstrainDOMStringParameters)?.exact;
      if(device!=='physical')throw new DOMException('Could not start video source','NotReadableError');
      return original({audio:false,video:true});
    };
  });await page.reload();
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('status')).toContainText('Câmeras virtuais');
  await page.getByRole('combobox',{name:'Câmera do dispositivo',exact:true}).selectOption('physical');await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.reload();
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('combobox',{name:'Câmera do dispositivo',exact:true})).toHaveValue('physical');await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Fotografar',exact:true}).click();await expect(page.locator('#state')).toHaveText('selecionada');
});
test('preferência de câmera desconectada não impede abrir a câmera disponível',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('tapago.camera-device','dispositivo-desconectado'));
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.getByRole('button',{name:'Fotografar',exact:true})).toBeEnabled();await expect(page.getByRole('combobox',{name:'Câmera do dispositivo',exact:true})).toHaveValue('');await page.getByRole('button',{name:'Cancelar',exact:true}).click();
});
test('galeria mantém seu seletor e o APK mantém a captura nativa',async({page})=>{
  await page.getByRole('button',{name:'Adicionar foto',exact:true}).click();await expect(page.locator('#state')).toHaveText('cancelada');expect(await page.evaluate(()=>(window as any).galleryOpened)).toBe(true);
  await page.evaluate(()=>Object.defineProperty(navigator,'userAgent',{value:'Android TaPagoAndroid/1.1.3'}));await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.locator('#state')).toHaveText('cancelada');expect(await page.evaluate(()=>(window as any).nativeCapture)).toBe(true);expect(await page.evaluate(()=>(window as any).cameraRequests)).toEqual([]);
});
for(const format of ['file','base64'])test(`APK prepara a foto retornada como ${format} sem buscar a URL blob bloqueada pela CSP`,async({page})=>{
  const jpeg=readFileSync('assets/demo-social/lucas.jpg').toString('base64');
  await page.evaluate(async({jpeg,format})=>{
    Object.defineProperty(navigator,'userAgent',{value:'Android TaPagoAndroid/1.1.3'});
    const bytes=Uint8Array.from(atob(jpeg),char=>char.charCodeAt(0)),file=new File([bytes],'captura.jpg',{type:'image/jpeg'});
    // A leitura de metadados do seletor também pode ser bloqueada pela CSP; o File continua válido.
    (window as any).nativeResult={canceled:false,assets:[{uri:URL.createObjectURL(file),...(format==='file'?{file}:{}),base64:jpeg,mimeType:file.type,fileSize:file.size,width:0,height:0}]};
    const originalFetch=window.fetch.bind(window);Object.assign(window,{photoFetches:0});window.fetch=(...args)=>{(window as any).photoFetches++;return originalFetch(...args);};
  },{jpeg,format});
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await expect(page.locator('#state')).toHaveText('selecionada');
  const result=await page.evaluate(async()=>{const state=window as any,thumb=new Image();thumb.src=state.photo.thumbnail;await thumb.decode();return {payload:state.photo,image:state.photo.image.startsWith('data:image/jpeg;base64,'),size:state.photo.image.length,thumbnail:[thumb.width,thumb.height],fetches:state.photoFetches};});
  expect(result.image).toBe(true);expect(result.size).toBeLessThanOrEqual(350000);expect(result.thumbnail).toEqual([128,128]);expect(result.fetches).toBe(0);
  expect(validWorkoutJpeg(Buffer.from(result.payload.image.split(',')[1],'base64'))).toBe(true);expect(validWorkoutJpeg(Buffer.from(result.payload.thumbnail.split(',')[1],'base64'))).toBe(true);
});
test('cancelar antes da permissão descarta e encerra o stream tardio',async({page})=>{
  await page.evaluate(()=>{
    const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=constraints=>new Promise(resolve=>{(window as any).releaseCamera=async()=>resolve(await get(constraints));});
  });
  await page.getByRole('button',{name:'Usar câmera',exact:true}).click();await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.locator('#state')).toHaveText('cancelada');
  await page.evaluate(()=>(window as any).releaseCamera());await expect.poll(()=>page.evaluate(()=>(window as any).cameraTracks.length)).toBe(1);expect(await page.evaluate(()=>(window as any).cameraTracks[0].readyState)).toBe('ended');
});
