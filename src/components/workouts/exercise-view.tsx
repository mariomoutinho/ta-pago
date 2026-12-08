import { exerciseVideoSource } from "@/features/personal/exercise-video";
import { ExerciseVideo } from "./exercise-video";
import { Image, Linking, Pressable, View } from "react-native";
import { useState } from "react";
import { Button, Label, Notice } from "@/components/personal/ui";
import type { Exercise, Prescription } from "../../../shared/workouts";
import { seriesFields, seriesValue } from "../../../shared/series";
import { ExerciseMediaPreview } from './exercise-media-preview';
export function ExerciseDetails({ exercise, collapsible = false, compact = false }: { exercise: Exercise; collapsible?: boolean; compact?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const visible = !collapsible || expanded;
  const [error, setError] = useState("");
  const video = exerciseVideoSource(exercise.videoUrl);
  if (compact) return <ExerciseMediaPreview key={exercise.id} exercise={exercise} />;
  return (
    <View style={{ gap: 8, marginBottom: 12 }}>
      {!compact && <><Label size={18} bold>
        {exercise.name}
      </Label>
      <Label muted>
        {[exercise.muscleGroup, exercise.category, exercise.equipment].filter(Boolean).join(" · ")}
      </Label></>}
      {collapsible && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? "Recolher" : "Expandir"} exercício ${exercise.name}`}
          aria-expanded={expanded}
          onPress={() => setExpanded(value => !value)}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Label bold>{expanded ? "Recolher exercício ▴" : "Expandir exercício ▾"}</Label>
        </Pressable>
      )}
      {visible && <>
      {!compact && !!exercise.description && <Label>{exercise.description}</Label>}
      {!compact && !!exercise.notes && <Label>{exercise.notes}</Label>}
      {!!exercise.imageUrl && !video && (
        <Image
          source={{ uri: exercise.imageUrl }}
          accessibilityLabel={exercise.name}
          style={{ width: "100%", height: 180 }}
          resizeMode="contain"
          onError={() => setError("Não foi possível carregar a imagem.")}
        />
      )}
      {video && (
        <ExerciseVideo key={video.url} source={video} title={exercise.name} />
      )}
      {!!exercise.videoUrl && !video && (
        <Button
          variant="secondary"
          onPress={() => {
            void Linking.openURL(exercise.videoUrl).catch(() =>
              setError("Não foi possível abrir o vídeo."),
            );
          }}
        >
          Abrir link de vídeo
        </Button>
      )}
      <Notice error>{error}</Notice>
      </>}
    </View>
  );
}
export function PrescriptionView({ item, hideSeries = false, hideParameters = false, showExerciseDetails = true, studentLoads = false, startRest }: { item: Prescription; hideSeries?: boolean; hideParameters?: boolean; showExerciseDetails?: boolean; studentLoads?: boolean; startRest?: (seconds: number, label: string) => void }) {
  const values = [
    item.sets !== null ? `${item.sets} séries` : "",
    item.repetitions ? `${item.repetitions} repetições` : "",
    item.load !== null ? `${item.load} kg` : "",
    item.durationSeconds !== null ? `Duração: ${item.durationSeconds} s` : "",
    item.restSeconds !== null ? `Descanso: ${item.restSeconds} s` : "",
    item.rir !== null ? `RIR: ${item.rir}` : "",
    item.rpe !== null ? `RPE: ${item.rpe}` : "",
    item.cadence ? `Cadência: ${item.cadence}` : "",
  ].filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {showExerciseDetails && item.exercise && <ExerciseDetails exercise={item.exercise} compact />}
      {!hideSeries && !!item.series?.length && <View style={{ gap: 8 }}>
        {item.series.map((row, i) => <View key={i} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[...seriesFields(row.type ?? "repetitions-load"), ...(studentLoads && !seriesFields(row.type ?? "repetitions-load").some(field => field.key === 'load') ? [{ key: 'load' as const, label: 'Carga (kg)' }] : [])].map(field => <View key={field.key} style={{ flex: 1, minWidth: 70, gap: 4 }}><Label size={12} bold>{field.label}</Label>{field.key === 'restSeconds' && startRest && !!row.restSeconds ? <Button variant="secondary" label={`Iniciar intervalo de ${row.restSeconds} segundos da série ${i + 1}`} onPress={() => startRest(row.restSeconds!, `${item.exercise?.name ?? 'Exercício'} · série ${i + 1}`)}>{row.restSeconds} s ▶</Button> : <Label>{seriesValue(row, field.key) || "—"}</Label>}</View>)}
        </View>)}
      </View>}
      {!hideParameters && values.filter(v => !(hideSeries || item.series?.length) || !(/ séries$| repetições$| kg$|^Descanso:|^Duração:/.test(v))).map((v) => (
        startRest && v.startsWith('Descanso:') && !!item.restSeconds ? <Button key={v} variant="secondary" label={`Iniciar intervalo de ${item.restSeconds} segundos`} onPress={() => startRest(item.restSeconds!, item.exercise?.name ?? 'Exercício')}>{v} ▶</Button> : <Label key={v}>{v}</Label>
      ))}
      {!!item.notes && <Notice>{item.notes}</Notice>}
      {item.dropSet && <View style={{ gap: 5 }}><Label bold size={13}>Drop-set · etapas de cada série</Label>{item.dropSet.stages.map((stage, index) => <Label key={index} size={12}>{index + 1}. {stage.repetitions} rep · {stage.load} kg{stage.reductionPercent != null ? ` · redução ${stage.reductionPercent}%` : ''}</Label>)}</View>}
      {item.alternativeExercise && <Notice>{"Alternativa: " + item.alternativeExercise.name + ". Utilize somente como alternativa ao exercício principal, seguindo a prescrição e as orientações do personal."}</Notice>}
    </View>
  );
}
