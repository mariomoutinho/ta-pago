import { useState } from "react";
import { View } from "react-native";
import { Notice } from "@/components/personal/ui";
import type { ExerciseVideoSource } from "@/features/personal/exercise-video";
import { nativeMediaUrl } from '@/features/native/capacitor';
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
  return (
    <View style={preview ? { width: "100%", height: "100%" } : { gap: 8 }}>
      {source.kind === "youtube" ? (
        <iframe
          title={`Vídeo: ${title}`}
          src={nativeMediaUrl(source.url)}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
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
          aria-label={`${preview ? "Miniatura" : "Vídeo"}: ${title}`}
          src={nativeMediaUrl(source.url)}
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
      {failed && !preview && (
        <Notice error>
          Não foi possível carregar o vídeo. Verifique a conexão e o link
          cadastrado.
        </Notice>
      )}
    </View>
  );
}
