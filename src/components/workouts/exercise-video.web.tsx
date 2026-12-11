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
 useEffect(()=>{
  const receive=(event:MessageEvent)=>{if(event.source===frameRef.current?.contentWindow&&event.origin===window.location.origin&&event.data==='tapago-video-dismiss')onDismiss?.();};
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[onDismiss]);
 const native=useNativeExerciseVideo(source.kind==='file'?source.url:''),t=useTheme();
 if(native.path){if(preview)return <NativeVideoThumbnail path={native.path} title={title} onError={onPreviewError}/>;
 return <View style={{gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={'Reproduzir vídeo de '+title} disabled={native.busy} onPress={()=>void native.play()} style={{width:'100%',aspectRatio:16/9,minHeight:200,borderRadius:10,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:t.backgroundSelected}}><NativeVideoThumbnail path={native.path} title={title}/><View pointerEvents="none" style={{position:'absolute',padding:16,borderRadius:30,backgroundColor:t.background}}><Play size={26} color={t.accent}/></View>{native.busy&&<Label>Carregando vídeo…</Label>}</Pressable><Notice error>{native.error}</Notice></View>;}
 return <View style={preview?{width:'100%',height:'100%'}:{gap:8}}>
 {source.kind==='youtube'?<iframe ref={frameRef} key={attempt} title={'Vídeo: '+title} srcDoc={silentYoutubeDocument(source.url,typeof window==='undefined'?'':window.location.origin,autoPlay)} allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" onError={()=>setFailed(true)} style={{width:'100%',aspectRatio:'16 / 9',minHeight:200,border:0,borderRadius:10,background:'#000'}}/>:<View style={{position:'relative'}}>
 <video ref={videoRef} key={attempt} aria-label={(preview?'Miniatura':'Vídeo')+': '+title} src={nativeMediaUrl(source.url)} controls={false} muted autoPlay={autoPlay&&!preview} loop={autoPlay&&!preview} disablePictureInPicture disableRemotePlayback playsInline preload="metadata" tabIndex={-1} data-silent-exercise="true" onVolumeChange={e=>keepSilent(e.currentTarget)} onPlay={e=>{keepSilent(e.currentTarget);setPlaying(true);}} onPause={()=>setPlaying(false)} onLoadedMetadata={e=>{keepSilent(e.currentTarget);if(preview)e.currentTarget.currentTime=Math.min(.1,e.currentTarget.duration/2||0);}} onError={()=>{setFailed(true);onPreviewError?.();}} style={{width:'100%',height:preview?'100%':undefined,minHeight:preview?undefined:200,objectFit:'contain',pointerEvents:'none',aspectRatio:preview?undefined:'16 / 9',borderRadius:10,background:'#000'}}/>
 {!preview&&!failed&&<Pressable accessibilityRole="button" accessibilityLabel={(playing?'Pausar':'Reproduzir')+' vídeo de '+title} onPress={()=>{const video=videoRef.current;if(!video)return;keepSilent(video);if(video.paused)void video.play().catch(()=>setFailed(true));else video.pause();}} style={{position:'absolute',...(playing?{left:12,bottom:12,width:44,height:44}:{left:'50%',top:'50%',marginLeft:-32,marginTop:-32,width:64,height:64}),borderRadius:32,backgroundColor:'#000B',borderWidth:1,borderColor:'#FFFFFF66',alignItems:'center',justifyContent:'center'}}>{playing?<Pause size={26} color="#FFFFFF"/>:<Play size={26} color="#FFFFFF"/>}</Pressable>}
 </View>}
 {failed&&!preview&&<><Notice error>Não foi possível carregar o vídeo. Verifique a conexão.</Notice><Button variant="secondary" onPress={()=>{setFailed(false);setAttempt(n=>n+1);}}>Tentar carregar novamente</Button></>}
 </View>;
}
