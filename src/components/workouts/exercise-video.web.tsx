import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Play from 'lucide-react-native/icons/play';
import Pause from 'lucide-react-native/icons/pause';
import { Button, Label, Notice } from '@/components/personal/ui';
import { type ExerciseVideoSource } from '@/features/personal/exercise-video';
import { silentYoutubeDocument } from '@/features/personal/silent-youtube';
import { nativeMediaUrl } from '@/features/native/capacitor';
import { useNativeExerciseVideo } from '@/hooks/use-native-exercise-video';
import { useTheme } from '@/hooks/use-theme';
import { NativeVideoThumbnail } from './native-video-thumbnail';
function keepSilent(video:HTMLVideoElement){if(!video.muted)video.muted=true;if(video.volume!==0)video.volume=0;}
export function ExerciseVideo({source,title,preview=false,autoPlay=false,onPreviewError,onDismiss}:{source:ExerciseVideoSource;title:string;preview?:boolean;autoPlay?:boolean;onPreviewError?:()=>void;onDismiss?:()=>void}){
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0),[playing,setPlaying]=useState(false),videoRef=useRef<HTMLVideoElement>(null),frameRef=useRef<HTMLIFrameElement>(null);
 const [controlsVisible,setControlsVisible]=useState(!autoPlay);
 useEffect(()=>{if(!controlsVisible||!playing)return;const hide=setTimeout(()=>setControlsVisible(false),2000);return()=>clearTimeout(hide);},[controlsVisible,playing]);
 const gesture=useRef<{x:number;y:number;id:number;dragging:boolean}|null>(null),ignoreClick=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [offset,setOffset]=useState(0),[closing,setClosing]=useState(false);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 useEffect(()=>{
  const receive=(event:MessageEvent)=>{if(event.source===frameRef.current?.contentWindow&&event.origin===window.location.origin&&event.data==='tapago-video-dismiss')onDismiss?.();};
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[onDismiss]);
 const native=useNativeExerciseVideo(source.kind==='file'?source.url:''),t=useTheme();
 if(native.path){if(preview)return <NativeVideoThumbnail path={native.path} title={title} onError={onPreviewError}/>;
 return <View style={{gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={'Reproduzir vídeo de '+title} disabled={native.busy} onPress={()=>void native.play()} style={{width:'100%',aspectRatio:16/9,minHeight:200,borderRadius:10,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:t.backgroundSelected}}><NativeVideoThumbnail path={native.path} title={title}/><View pointerEvents="none" style={{position:'absolute',padding:16,borderRadius:30,backgroundColor:t.background}}><Play size={26} color={t.accent}/></View>{native.busy&&<Label>Carregando vídeo…</Label>}</Pressable><Notice error>{native.error}</Notice></View>;}
 return <View style={preview?{width:'100%',height:'100%'}:{gap:8}}>
 {source.kind==='youtube'?<iframe ref={frameRef} key={attempt} title={'Vídeo: '+title} srcDoc={silentYoutubeDocument(source.url,typeof window==='undefined'?'':window.location.origin,autoPlay,source.portrait)} allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" onError={()=>setFailed(true)} style={{width:'100%',aspectRatio:source.portrait?'9 / 16':'16 / 9',maxWidth:source.portrait?360:undefined,display:'block',marginInline:'auto',minHeight:200,border:0,borderRadius:10,background:'#000'}}/>:<div data-testid={preview?undefined:'local-video-surface'} style={{position:'relative',touchAction:onDismiss?'none':undefined,transform:`translateY(${offset}px)`,opacity:closing?0:Math.max(.35,1+offset/350),transition:closing?'transform 180ms ease-in, opacity 180ms ease-in':'none'}}
 onPointerDown={event=>{if(!onDismiss||preview||!event.isPrimary||event.button!==0)return;event.stopPropagation();gesture.current={x:event.clientX,y:event.clientY,id:event.pointerId,dragging:false};}}
 onPointerMove={event=>{const start=gesture.current;if(!start||start.id!==event.pointerId)return;const dy=event.clientY-start.y,dx=event.clientX-start.x;if(dy<-12&&Math.abs(dy)>Math.abs(dx)*1.5){start.dragging=true;event.currentTarget.setPointerCapture(event.pointerId);}if(start.dragging){event.stopPropagation();setOffset(Math.min(0,dy));}}}
 onPointerUp={event=>{const start=gesture.current;gesture.current=null;if(!start||!start.dragging)return;event.stopPropagation();ignoreClick.current=Date.now()+400;const dy=event.clientY-start.y,dx=event.clientX-start.x;if(dy<-64&&Math.abs(dy)>Math.abs(dx)*1.5){videoRef.current?.pause();if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)onDismiss?.();else{setClosing(true);setOffset(-250);timer.current=setTimeout(()=>onDismiss?.(),180);}}else setOffset(0);}}
 onPointerCancel={()=>{gesture.current=null;setOffset(0);}}
 role="group" aria-label={'Controles do vídeo de '+title} tabIndex={preview?-1:0}
 onKeyDown={event=>{if(!preview&&event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setControlsVisible(true);}}}
 onClick={()=>{if(!preview&&Date.now()>=ignoreClick.current)setControlsVisible(value=>playing?!value:true);}}>
 <video ref={videoRef} key={attempt} aria-label={(preview?'Miniatura':'Vídeo')+': '+title} src={nativeMediaUrl(source.url)} controls={false} muted autoPlay={autoPlay&&!preview} disablePictureInPicture disableRemotePlayback playsInline preload="metadata" tabIndex={-1} data-silent-exercise="true" onVolumeChange={e=>keepSilent(e.currentTarget)} onPlay={e=>{keepSilent(e.currentTarget);setPlaying(true);setControlsVisible(false);}} onPause={()=>{setPlaying(false);setControlsVisible(true);}} onEnded={()=>{setPlaying(false);setControlsVisible(true);}} onLoadedData={e=>{if(autoPlay&&!preview)void e.currentTarget.play().catch(()=>setControlsVisible(true));}} onLoadedMetadata={e=>{keepSilent(e.currentTarget);if(preview)e.currentTarget.currentTime=Math.min(.1,e.currentTarget.duration/2||0);}} onError={()=>{setFailed(true);onPreviewError?.();}} style={{width:'100%',height:preview?'100%':undefined,minHeight:preview?undefined:200,objectFit:'contain',pointerEvents:'none',aspectRatio:preview?undefined:'16 / 9',borderRadius:10,background:'#000'}}/>
 {!preview&&!failed&&controlsVisible&&<Pressable accessibilityRole="button" accessibilityLabel={(playing?'Pausar':'Reproduzir')+' vídeo de '+title} onPress={event=>{event.stopPropagation();if(Date.now()<ignoreClick.current)return;const video=videoRef.current;if(!video)return;keepSilent(video);if(video.paused){setControlsVisible(false);void video.play().catch(()=>setControlsVisible(true));}else video.pause();}} style={{position:'absolute',left:'50%',top:'50%',marginLeft:-32,marginTop:-32,width:64,height:64,borderRadius:32,backgroundColor:'#000B',borderWidth:1,borderColor:'#FFFFFF66',alignItems:'center',justifyContent:'center'}}>{playing?<Pause size={26} color="#FFFFFF"/>:<Play size={26} color="#FFFFFF"/>}</Pressable>}
 </div>}
 {failed&&!preview&&<><Notice error>Não foi possível carregar o vídeo. Verifique a conexão.</Notice><Button variant="secondary" onPress={()=>{setFailed(false);setAttempt(n=>n+1);}}>Tentar carregar novamente</Button></>}
 </View>;
}
