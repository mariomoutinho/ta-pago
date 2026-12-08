import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import Play from 'lucide-react-native/icons/play';
import { Button, Label, Notice } from "@/components/personal/ui";
import { exerciseVideoPlaybackUrl, exerciseVideoWatchUrl, type ExerciseVideoSource } from "@/features/personal/exercise-video";
import { nativeMediaUrl } from '@/features/native/capacitor';
import { useNativeExerciseVideo } from '@/hooks/use-native-exercise-video';
import { useTheme } from '@/hooks/use-theme';
import { NativeVideoThumbnail } from './native-video-thumbnail';

function keepSilent(video:HTMLVideoElement){if(!video.muted)video.muted=true;if(video.volume!==0)video.volume=0;}
export function ExerciseVideo({
  source,
  title,
  preview = false,
  onPreviewError,
}: {
  source: ExerciseVideoSource;
  title: string;
  preview?: boolean;
  onPreviewError?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const native = useNativeExerciseVideo(source.kind === 'file' ? source.url : ''), t=useTheme();
  const mediaUrl = nativeMediaUrl(source.url);
  const playbackUrl = exerciseVideoPlaybackUrl(source, typeof window === 'undefined' ? '' : window.location.origin);
  if(native.path){
    if(preview)return <NativeVideoThumbnail path={native.path} title={title} onError={onPreviewError}/>;
    return <View style={{gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={'Reproduzir vídeo de '+title} disabled={native.busy} onPress={()=>void native.play()} style={{width:'100%',aspectRatio:16/9,borderRadius:10,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:t.backgroundSelected}}>
      <NativeVideoThumbnail path={native.path} title={title}/><View pointerEvents="none" style={{position:'absolute',padding:16,borderRadius:30,backgroundColor:t.background}}><Play size={26} color={t.accent}/></View>
      {native.busy&&<View style={{position:'absolute',bottom:8,padding:8,borderRadius:8,backgroundColor:t.background}}><Label>Carregando vídeo…</Label></View>}
    </Pressable><Notice error>{native.error}</Notice></View>;
  }
  return (
    <View style={preview ? { width: "100%", height: "100%" } : { gap: 8 }}>
      {source.kind === "youtube" ? (
        <iframe
          key={attempt}
          title={`Vídeo: ${title}`}
          src={nativeMediaUrl(playbackUrl)}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onError={() => setFailed(true)}
          style={{
            width: "100%",
            aspectRatio: "16 / 9",
            minHeight: 200,
            border: 0,
            borderRadius: 10,
            background: "#000",
          }}
        />
      ) : (
        <video
          key={attempt}
          aria-label={`${preview ? "Miniatura" : "Vídeo"}: ${title}`}
          src={mediaUrl}
          controls={!preview}
          muted
          data-silent-exercise="true"
          disablePictureInPicture
          onVolumeChange={event=>keepSilent(event.currentTarget)}
          onPlay={event=>keepSilent(event.currentTarget)}
          tabIndex={preview ? -1 : undefined}
          playsInline
          preload="metadata"
          onLoadedMetadata={event => {
            keepSilent(event.currentTarget);
            if (preview) {
              const video = event.currentTarget;
              video.currentTime = Math.min(0.1, video.duration / 2 || 0);
            }
          }}
          onError={() => { setFailed(true); onPreviewError?.(); }}
          style={{
            width: "100%",
            height: preview ? "100%" : undefined,
            objectFit: "contain",
            pointerEvents: preview ? "none" : undefined,
            aspectRatio: preview ? undefined : "16 / 9",
            borderRadius: 10,
            background: "#000",
          }}
        />
      )}
      {source.kind==='file'&&!preview&&<style>{'video[data-silent-exercise]::-webkit-media-controls-mute-button,video[data-silent-exercise]::-webkit-media-controls-volume-slider{display:none!important}'}</style>}
      {source.kind === 'file' && failed && !preview && <Button variant="secondary" onPress={()=>{setFailed(false);setAttempt(value=>value+1);}}>Tentar carregar novamente</Button>}
      {source.kind === 'youtube' && !preview && <View style={{ gap: 8 }}>
        <Button variant="secondary" onPress={() => { setFailed(false); setAttempt(value => value + 1); }}>Recarregar vídeo</Button>
        <Button variant="secondary" onPress={() => { void Linking.openURL(exerciseVideoWatchUrl(source)).catch(() => setFailed(true)); }}>Abrir no YouTube</Button>
      </View>}
      {failed && !preview && (
        <Notice error>
          Não foi possível carregar o vídeo. Verifique a conexão e o link
          cadastrado.
        </Notice>
      )}
    </View>
  );
}
