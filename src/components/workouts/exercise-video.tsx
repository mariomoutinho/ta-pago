import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { WebView } from "react-native-webview";
import { Button, Notice } from "@/components/personal/ui";
import { apiBase } from "@/features/personal/api";
import { readSession } from "@/features/personal/session-storage";
import { exerciseVideoPlaybackUrl, exerciseVideoWatchUrl, exerciseVideoNavigationAllowed, type ExerciseVideoSource } from "@/features/personal/exercise-video";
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
  const origin = new URL(apiBase()).origin;
  const privateVideo = source.kind === "file" && new URL(source.url).origin === origin && new URL(source.url).pathname.startsWith("/api/exercise-videos/");
  const [session, setSession] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (privateVideo) void readSession().then(value => { if (active) setSession(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [privateVideo]);
  const escaped = exerciseVideoPlaybackUrl(source, origin)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const element =
    source.kind === "youtube"
      ? `<iframe src="${escaped}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
      : privateVideo
        ? `<video ${preview ? "" : "controls"} muted playsinline preload="metadata"></video><script>fetch(${JSON.stringify(source.url).replace(/</g, "\\u003c")},{headers:{Authorization:${JSON.stringify(`Bearer ${session ?? ""}`)}}}).then(function(r){if(!r.ok)throw Error('video');return r.blob()}).then(function(blob){document.querySelector('video').src=URL.createObjectURL(blob)}).catch(function(){window.ReactNativeWebView.postMessage('video-error')})</script>`
        : `<video src="${escaped}" ${preview ? "" : "controls"} muted playsinline preload="metadata"></video>`;
  const silentScript = `<script>var silent=document.querySelector('video');if(silent){var mute=function(){if(!silent.muted)silent.muted=true;if(silent.volume!==0)silent.volume=0};mute();silent.addEventListener('volumechange',mute);silent.addEventListener('play',mute)}</script><style>video::-webkit-media-controls-mute-button,video::-webkit-media-controls-volume-slider{display:none!important}</style>`;
  const previewScript = preview ? `<script>var video=document.querySelector('video');if(video){video.addEventListener('loadedmetadata',function(){video.currentTime=Math.min(0.1,video.duration/2||0)});video.addEventListener('error',function(){window.ReactNativeWebView.postMessage('video-error')})}</script>` : "";
  const fail = () => { setFailed(true); onPreviewError?.(); };
  return (
    <View style={preview ? { width: "100%", height: "100%" } : { gap: 8 }}>
      <View
        style={{
          width: "100%",
          aspectRatio: preview ? undefined : 16 / 9,
          height: preview ? "100%" : undefined,
          minHeight: preview ? 0 : 200,
          borderRadius: 10,
          overflow: "hidden",
          backgroundColor: "#000",
        }}
      >
        {(!privateVideo || session) && <WebView
          key={attempt}
          accessibilityLabel={`${preview ? "Miniatura" : "Vídeo"}: ${title}`}
          source={{
            html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe,video{width:100%;height:100%;border:0;object-fit:contain}</style></head><body>${element}${silentScript}${previewScript}</body></html>`,
            baseUrl: `${origin}/`,
          }}
          originWhitelist={["*"]}
          onShouldStartLoadWithRequest={request => exerciseVideoNavigationAllowed(request.url, source, origin)}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction
          scrollEnabled={false}
          setSupportMultipleWindows={false}
          onError={fail}
          onHttpError={fail}
          onMessage={event => { if (event.nativeEvent.data === "video-error") fail(); }}
          style={{ flex: 1, backgroundColor: "#000" }}
        />}
      </View>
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
