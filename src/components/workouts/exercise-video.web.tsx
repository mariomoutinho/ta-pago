import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Button, Notice } from "@/components/personal/ui";
import { exerciseVideoPlaybackUrl, exerciseVideoWatchUrl, type ExerciseVideoSource } from "@/features/personal/exercise-video";
import { isCapacitorAndroid, nativeMediaUrl, nativeRequest } from '@/features/native/capacitor';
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
  const [nativeBusy, setNativeBusy] = useState(false), [nativeError, setNativeError] = useState('');
  const pendingNative = useRef<string | null>(null);
  useEffect(()=>()=>{if(pendingNative.current)void nativeRequest('cancelExerciseVideo',{requestId:pendingNative.current}).catch(()=>{});},[]);
  const mediaUrl = nativeMediaUrl(source.url);
  const nativePath = source.kind === 'file' && isCapacitorAndroid() ? (()=>{try { const url = new URL(mediaUrl); return url.origin === window.location.origin && /^\/api\/exercise-videos\/[a-f0-9]{64}\/[a-f0-9]{32}\.mp4$/.test(url.pathname) ? url.pathname : null; } catch { return null; }})() : null;
  const playbackUrl = exerciseVideoPlaybackUrl(source, typeof window === 'undefined' ? '' : window.location.origin);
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
          tabIndex={preview ? -1 : undefined}
          playsInline
          preload="metadata"
          onLoadedMetadata={event => {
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
      {nativePath && !preview && <View style={{ gap: 8 }}>
        <Button variant="secondary" disabled={nativeBusy} onPress={async()=>{
          setNativeBusy(true); setNativeError('');
          const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`; pendingNative.current = requestId;
          try { await nativeRequest('playExerciseVideo', { path: nativePath, requestId }); }
          catch (error) { setNativeError(error instanceof Error ? error.message : 'Não foi possível carregar o vídeo no Android.'); }
          finally { pendingNative.current = null; setNativeBusy(false); }
        }}>{nativeBusy ? 'Carregando vídeo no Android…' : 'Reproduzir pelo Android'}</Button>
        <Notice error>{nativeError}</Notice>
      </View>}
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
