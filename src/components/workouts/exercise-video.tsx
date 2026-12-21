import { useEffect, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { Notice } from "@/components/personal/ui";
import { apiBase } from "@/features/personal/api";
import { readSession } from "@/features/personal/session-storage";
import { exerciseVideoPlaybackUrl, exerciseVideoNavigationAllowed, type ExerciseVideoSource } from "@/features/personal/exercise-video";
import { silentYoutubeDocument } from "@/features/personal/silent-youtube";
export function ExerciseVideo({
  source,
  title,
  preview = false,
  autoPlay = false,
  onPreviewError,
  onDismiss,
}: {
  source: ExerciseVideoSource;
  title: string;
  preview?: boolean;
  autoPlay?: boolean;
  onPreviewError?: () => void;
  onDismiss?: () => void;
}) {
  const [failed, setFailed] = useState(false);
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
        ? `<video ${autoPlay&&!preview ? "autoplay" : ""} muted playsinline preload="metadata"></video><script>fetch(${JSON.stringify(source.url).replace(/</g, "\\u003c")},{headers:{Authorization:${JSON.stringify(`Bearer ${session ?? ""}`)}}}).then(function(r){if(!r.ok)throw Error('video');return r.blob()}).then(function(blob){document.querySelector('video').src=URL.createObjectURL(blob)}).catch(function(){window.ReactNativeWebView.postMessage('video-error')})</script>`
        : `<video src="${escaped}" ${autoPlay&&!preview ? "autoplay" : ""} muted playsinline preload="metadata"></video>`;
  const silentScript = preview ? `<script>var v=document.querySelector("video");v.muted=true;v.volume=0;</script>` : `<button id="toggle" aria-label="Reproduzir vídeo" style="display:${autoPlay?'none':'flex'}"></button><script>
    var video=document.querySelector('video'),button=document.getElementById('toggle'),controlsTimer;
    function mute(){if(!video.muted)video.muted=true;if(video.volume!==0)video.volume=0}
    function hide(){clearTimeout(controlsTimer);button.style.display='none'}
    function label(){var text=video.paused?'Reproduzir vídeo':'Pausar vídeo';button.setAttribute('aria-label',text);button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(video.paused?'<path d="M7 4v16l13-8z"/>':'<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>')+'</svg>'}
    function show(){clearTimeout(controlsTimer);label();button.style.display='flex';if(!video.paused)controlsTimer=setTimeout(hide,2000)}
    mute();label();video.addEventListener('volumechange',mute);
    video.addEventListener('play',function(){mute();label();hide()});video.addEventListener('pause',show);video.addEventListener('ended',show);
    video.addEventListener('loadeddata',function(){${autoPlay?'video.play().catch(show)':''}});
    document.body.onclick=function(){if(!video.paused&&button.style.display!=='none')hide();else show()};
    button.onclick=function(e){e.stopPropagation();if(video.paused)video.play().catch(show);else video.pause()};
    </script><style>#toggle{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;border:1px solid #ffffff66;background:#000b;color:#fff;align-items:center;justify-content:center}#toggle svg{width:26px;height:26px;fill:currentColor;pointer-events:none}</style>`;
  const previewScript = preview ? `<script>var video=document.querySelector('video');if(video){video.addEventListener('loadedmetadata',function(){video.currentTime=Math.min(0.1,video.duration/2||0)});video.addEventListener('error',function(){window.ReactNativeWebView.postMessage('video-error')})}</script>` : "";
  const fail = () => { setFailed(true); onPreviewError?.(); };
  return (
    <View style={preview ? { width: "100%", height: "100%" } : { gap: 8 }}>
      <View
        style={{
          width: "100%",
          aspectRatio: preview ? undefined : source.portrait ? 9 / 16 : 16 / 9,
          maxWidth: source.portrait ? 360 : undefined,
          alignSelf: 'center',
          height: preview ? "100%" : undefined,
          minHeight: preview ? 0 : 200,
          borderRadius: 10,
          overflow: "hidden",
          backgroundColor: "#000",
        }}
      >
        {(!privateVideo || session) && <WebView
          accessibilityLabel={`${preview ? "Miniatura" : "Vídeo"}: ${title}`}
          source={{
            html: source.kind === "youtube" ? silentYoutubeDocument(source.url,origin,autoPlay,source.portrait) : `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000;position:relative}iframe,video{width:100%;height:100%;border:0;object-fit:contain}</style></head><body>${element}${silentScript}${previewScript}</body></html>`,
            baseUrl: `${origin}/`,
          }}
          originWhitelist={["*"]}
          onShouldStartLoadWithRequest={request => exerciseVideoNavigationAllowed(request.url, source, origin)}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          mediaPlaybackRequiresUserAction={!autoPlay}
          scrollEnabled={false}
          setSupportMultipleWindows={false}
          onError={fail}
          onHttpError={fail}
          onMessage={event => { if (event.nativeEvent.data === "video-error") fail(); else if (event.nativeEvent.data === 'tapago-video-dismiss') onDismiss?.(); }}
          style={{ flex: 1, backgroundColor: "#000" }}
        />}
      </View>
      {failed && !preview && (
        <Notice error>
          Não foi possível carregar o vídeo. Verifique a conexão e o link
          cadastrado.
        </Notice>
      )}
    </View>
  );
}
