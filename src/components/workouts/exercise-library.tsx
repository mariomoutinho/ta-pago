import { useEffect, useRef, useState, type ReactNode } from "react";
import { matchesExerciseSearch, normalizeExerciseSearch as normalize } from '../../../shared/exercise-search';
import { Image, Platform, Pressable, View } from "react-native";
import X from 'lucide-react-native/icons/x';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import Plus from 'lucide-react-native/icons/plus';
import Check from 'lucide-react-native/icons/check';
import Star from 'lucide-react-native/icons/star';
import Play from 'lucide-react-native/icons/play';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import BicepsFlexed from 'lucide-react-native/icons/biceps-flexed';
import Tag from 'lucide-react-native/icons/tag';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import Pencil from 'lucide-react-native/icons/pencil';
import Archive from 'lucide-react-native/icons/archive';
import Eye from 'lucide-react-native/icons/eye';
import { exerciseVideoSource, exerciseVideoThumbnail } from "@/features/personal/exercise-video";
import { IconButton, studioWebProps } from '../studio/controls';
import { SearchInput } from '../studio/search-input';
import { PrescriptionAction } from './prescription-action';
import { useTheme } from "@/hooks/use-theme";
import { useResource } from "@/features/personal/use-resource";
import { api, message } from "@/features/personal/api";
import { pickVideo, uploadVideo } from "@/features/personal/video-upload";
import type { DocumentPickerAsset } from "expo-document-picker";
import {
  Badge,
  Button,
  Card,
  Choices,
  Confirm,
  Dialog,
  Empty,
  Field,
  Label,
  Notice,
  s,
} from "@/components/personal/ui";
import {
  exerciseSchema,
  type Exercise,
  type ExerciseData,
} from "../../../shared/workouts";
import { SaveForm, TextFields } from "./form";
import { ExerciseDetails } from "./exercise-view";
import { ExerciseVideo } from "./exercise-video";
const muscleGroups = ["Peitoral", "Dorsal", "Bíceps", "Tríceps", "Inferiores", "Quadríceps", "Posteriores de coxa", "Glúteos", "Panturrilhas", "Ombros", "Abdômen", "Trapézio", "Antebraço"];
const categories = ["Musculação", "Aeróbico", "Funcional", "Alongamento", "Em casa", "Mobilidade", "Elástico", "MAT Pilates", "Laboral"];
function FilterChip({ label, remove }: { label: string; remove: () => void }) {
  const t = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Remover filtro ${label}`} onPress={remove}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderRadius: 8, borderColor: t.accent, backgroundColor: t.accentSoft, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ flexShrink: 1 }}><Label size={12} bold>{label}</Label></View>
    <X size={16} strokeWidth={1.75} color={t.accent} />
  </Pressable>;
}
function OptionField({ label, value, options, change }: {
  label: string; value: string; options: string[]; change: (value: string) => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const optionLabel = label.replace(" *", "").replace(" (opcional)", "");
  return <View style={{ gap: 6, marginBottom: 14 }}>
    <Field label={label} value={value} onChangeText={change} />
    <Pressable accessibilityRole="button" accessibilityLabel={`Listar ${optionLabel}`}
      aria-expanded={open} onPress={() => setOpen(current => !current)}
      style={{ padding: 12, borderRadius: 8, borderWidth: 1, borderColor: t.border, backgroundColor: t.backgroundElement }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Label>{open ? "Fechar opções" : "Selecionar da lista"}</Label>{open ? <ChevronUp size={18} color={t.textSecondary} /> : <ChevronDown size={18} color={t.textSecondary} />}</View>
    </Pressable>
    {open && <View style={{ borderWidth: 1, borderColor: t.border, borderRadius: 8, overflow: "hidden" }}>
      {options.map(option => <Pressable key={option} accessibilityRole="button"
        accessibilityLabel={`${optionLabel}: ${option}`}
        onPress={() => { change(option); setOpen(false); }}
        style={({ pressed }) => ({ padding: 12, minHeight: 44, backgroundColor: pressed || value === option ? t.accentSoft : t.backgroundElement })}>
        <Label>{option}</Label>
      </Pressable>)}
    </View>}
  </View>;
}
const empty: ExerciseData = {
  name: "",
  muscleGroup: "",
  category: "",
  equipment: "",
  description: "",
  imageUrl: "",
  videoUrl: "",
  notes: "",
  status: "ativo",
};
export function ExerciseForm({
  exercise,
  done,
  cancel,
  exercises,
}: {
  exercises: Exercise[];
  exercise?: Exercise;
  done: (exercise: Exercise) => void;
  cancel: () => void;
}) {
  const [data, setData] = useState<ExerciseData>(exercise ?? empty);
  const [videoMode, setVideoMode] = useState(exercise?.videoUrl.includes("/api/exercise-videos/") ? "upload" : "url");
  const [videoFile, setVideoFile] = useState<DocumentPickerAsset | null>(null);
  const [videoError, setVideoError] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const chooseVideo = async () => {
    setVideoError("");
    try {
      const selected = await pickVideo();
      if (selected.canceled) return;
      const file = selected.assets[0];
      if (!/\.mp4$/i.test(file.name) || (file.size ?? 0) > 25 * 1024 * 1024) throw new Error("Selecione um vídeo MP4 de até 25 MB.");
      setVideoFile(file);
    } catch (error) { setVideoError(message(error)); }
  };
  return (
    <Card>
      <Label size={20} bold>
        {exercise ? "Editar exercício" : "Cadastrar exercício"}
      </Label>
      <SaveForm
        label="Salvar exercício"
        cancel={cancel}
        save={async () => {
          const parsed = exerciseSchema.safeParse(data);
          if (!parsed.success)
            throw new Error(
              parsed.error.issues.map((i) => i.message).join(" · "),
            );
          if (videoFile && videoMode === "upload") {
            setUploadProgress(0);
            try {
              const videoUrl = await uploadVideo(videoFile, setUploadProgress);
              parsed.data.videoUrl = videoUrl;
              setData(current => ({ ...current, videoUrl }));
              setVideoFile(null);
            } finally { setUploadProgress(null); }
          }
          done(
            await api<Exercise>(
              exercise ? `/exercises/${exercise.id}` : "/exercises",
              exercise ? "PUT" : "POST",
              parsed.data,
            ),
          );
        }}
      >
        <TextFields
          value={data}
          change={setData}
          fields={[
            ["name", "Nome do exercício *"],
          ]}
        />
        <OptionField label="Grupo muscular (opcional)" value={data.muscleGroup}
          options={[...new Set([...muscleGroups, ...exercises.map(e => e.muscleGroup)])].filter(Boolean)}
          change={muscleGroup => setData(current => ({ ...current, muscleGroup }))} />
        <OptionField label="Categoria *" value={data.category}
          options={[...new Set([...categories, ...exercises.map(e => e.category)])].filter(Boolean)}
          change={category => setData(current => ({ ...current, category }))} />
        <TextFields value={data} change={setData} fields={[
            ["description", "Descrição / instruções"],
            ["imageUrl", "Imagem (URL http/https)"],
            ["notes", "Observações do exercício"],
          ]}
        />
        <Choices label="Vídeo do exercício" value={videoMode}
          onChange={mode => { if (mode === videoMode) return; setVideoMode(mode); setVideoFile(null); setVideoError(""); setData(current => ({ ...current, videoUrl: "" })); }}
          options={[{ value: "url", label: "YouTube / URL" }, { value: "upload", label: "Enviar vídeo" }]} />
        {videoMode === "url" ? <Field label="Vídeo (URL http/https)" placeholder="Cole o link do YouTube" value={data.videoUrl}
          onChangeText={videoUrl => setData(current => ({ ...current, videoUrl }))} /> : <View style={{ gap: 8 }}>
          <Label muted>Envie um MP4 de até 25 MB, preferencialmente H.264. Ele será reproduzido no Tá Pago, sem marcas do YouTube.</Label>
          <Button variant="secondary" disabled={uploadProgress !== null} onPress={() => void chooseVideo()}>{videoFile || data.videoUrl ? "Trocar vídeo" : "Selecionar vídeo do dispositivo"}</Button>
          <Label>{videoFile ? videoFile.name : data.videoUrl ? "Vídeo enviado e salvo." : "Nenhum vídeo selecionado."}</Label>
          {!!(videoFile || data.videoUrl) && <Button variant="secondary" disabled={uploadProgress !== null} onPress={() => { setVideoFile(null); setData(current => ({ ...current, videoUrl: "" })); }}>Remover vídeo</Button>}
          <Notice>{uploadProgress === null ? "O vídeo será enviado ao salvar o exercício." : `Enviando vídeo… ${uploadProgress}%`}</Notice>
        </View>}
        <Notice error>{videoError}</Notice>
      </SaveForm>
    </Card>
  );
}
export function ExerciseEditDialog({ exercise, exercises, close, done }: { exercise: Exercise; exercises: Exercise[]; close: () => void; done: (exercise: Exercise) => void }) {
  return <Dialog title={`Editar ${exercise.name}`} onClose={close}>
    <ExerciseForm key={exercise.id} exercises={exercises} exercise={exercise} cancel={close} done={done} />
  </Dialog>;
}
export function ExerciseThumbnail({ exercise, size = 64, width = size }: { exercise: Exercise; size?: number; width?: number }) {
  const t = useTheme();
  const [failed, setFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => { setFailed(false); setVideoFailed(false); }, [exercise.videoUrl, exercise.imageUrl]);
  const video = exerciseVideoSource(exercise.videoUrl);
  const uri = exerciseVideoThumbnail(exercise.videoUrl) ?? exercise.imageUrl;
  if (video?.kind === "file" && !videoFailed) return (
    <View pointerEvents="none" style={{ width, height: size }}>
      <ExerciseVideo key={video.url} source={video} title={exercise.name} preview onPreviewError={() => setVideoFailed(true)} />
    </View>
  );
  return uri && !failed ? Platform.OS === 'web' ? <img src={uri} alt={`Miniatura: ${exercise.name}`} width={width} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} style={{ objectFit: 'contain', display: 'block', width, height: size }} /> : (
    <Image source={{ uri }} accessibilityLabel={`Miniatura: ${exercise.name}`}
      style={{ width, height: size }} resizeMode="contain" onError={() => setFailed(true)} />
  ) : <Dumbbell size={Math.min(28, size - 8)} strokeWidth={1.75} color={t.accent} />;
}

export function ExerciseLibrary({
  select,
  selectionDisabled = false,
  includedExerciseIds = [],
  selectionTitle = "Adicionar ao treino",
  toolbar,
}: {
  select?: (exercise: Exercise) => void;
  selectionDisabled?: boolean;
  includedExerciseIds?: readonly string[];
  selectionTitle?: string;
  toolbar?: ReactNode;
}) {
  const t = useTheme();
  const [contentWidth, setContentWidth] = useState(0);
  const compact = contentWidth < 720;
  const [menu, setMenu] = useState<Exercise | null>(null);
  const included = new Set(includedExerciseIds);
  const selectionLock = useRef(false);
  const favoriteLocks = useRef(new Set<string>());
  useEffect(() => { if (!selectionDisabled) selectionLock.current = false; }, [selectionDisabled]);
  const [filterPanel, setFilterPanel] = useState<"muscle" | "category" | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const { data, loading, error, reload } =
    useResource<Exercise[]>("/exercises");
  const [edit, setEdit] = useState<Exercise | "new" | null>(null);
  const [archive, setArchive] = useState<Exercise | null>(null);
  const [search, setSearch] = useState("");
  const [muscle, setMuscle] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("ativo");
  const [success, setSuccess] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [savingFavorites, setSavingFavorites] = useState<string[]>([]);
  const [favoriteError, setFavoriteError] = useState("");
  const isFavorite = (exercise: Exercise) => favorites[exercise.id] ?? exercise.favorite ?? false;
  const saveFavorite = async (exercise: Exercise) => {
    if (favoriteLocks.current.has(exercise.id)) return;
    favoriteLocks.current.add(exercise.id);
    setSavingFavorites(current => [...current, exercise.id]);
    setFavoriteError("");
    try {
      const saved = await api<Exercise>(`/exercises/${exercise.id}/favorite`, "PUT", { favorite: !isFavorite(exercise) });
      setFavorites(current => ({ ...current, [exercise.id]: !!saved.favorite }));
    } catch (error) { setFavoriteError(message(error)); }
    finally { favoriteLocks.current.delete(exercise.id); setSavingFavorites(current => current.filter(id => id !== exercise.id)); }
  };
  const visible = data?.filter(
    (e) =>
      e.status === status &&
      (!onlyFavorites || isFavorite(e)) &&
      matchesExerciseSearch(e.name, search) &&
      normalize(e.muscleGroup).includes(normalize(muscle)) &&
      normalize(e.category).includes(normalize(category)),
  );
  const toggleExpanded = (id: string) => setExpanded(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  const choose = (exercise: Exercise) => {
    if (!select || selectionDisabled || included.has(exercise.id) || selectionLock.current) return;
    selectionLock.current = true;
    try { select(exercise); } finally { requestAnimationFrame(() => { selectionLock.current = false; }); }
  };
  return (
    <View testID="exercise-library" onLayout={event => setContentWidth(event.nativeEvent.layout.width)} style={{ gap: 14, width: '100%', minWidth: 0 }}>
      <View testID="library-toolbar" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: t.border, backgroundColor: t.background }}>
        {toolbar}
        <View style={{ flexGrow: 1 }} />
        <PrescriptionAction title="Criar exercício" icon={Plus} primary disabled={edit === 'new'} onPress={() => { setSuccess(''); setEdit('new'); }} />
      </View>
      {edit === 'new' && <ExerciseForm exercises={data ?? []} cancel={() => setEdit(null)} done={exercise => {
        setEdit(null); setSuccess('Exercício salvo.'); void reload(); if (select) choose(exercise);
      }} />}
      <View testID="library-surface" style={{ gap: 14, padding: compact ? 14 : 20, borderRadius: 20, borderWidth: 1, borderColor: t.border, backgroundColor: t.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 48, height: 48, borderRadius: 13, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Dumbbell size={27} strokeWidth={1.75} color={t.accent} /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 5 }}><Label bold size={compact ? 19 : 22}>Biblioteca de exercícios</Label><View style={{ alignSelf: 'flex-start' }}><Badge>Meus exercícios · biblioteca privada</Badge></View></View>
        </View>
        <View testID="library-filters" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <View style={{ flexGrow: 2, flexBasis: contentWidth >= 1000 ? 300 : contentWidth >= 600 ? 260 : '100%', minWidth: 0 }}><SearchInput label="Buscar exercícios..." value={search} onChange={setSearch} /></View>
          <View style={{ flexGrow: 1, flexBasis: 190 }}><PrescriptionAction icon={BicepsFlexed} title="Grupos musculares" expanded={filterPanel === 'muscle'} style={{ paddingRight: 32 }} accent={!!muscle} onPress={() => setFilterPanel(filterPanel === 'muscle' ? null : 'muscle')} /><View pointerEvents="none" style={{ position: 'absolute', right: 10, top: 14 }}><ChevronDown size={16} color={t.textSecondary} /></View></View>
          <View style={{ flexGrow: 1, flexBasis: 160 }}><PrescriptionAction icon={Tag} title="Categorias" expanded={filterPanel === 'category'} style={{ paddingRight: 32 }} accent={!!category} onPress={() => setFilterPanel(filterPanel === 'category' ? null : 'category')} /><View pointerEvents="none" style={{ position: 'absolute', right: 10, top: 14 }}><ChevronDown size={16} color={t.textSecondary} /></View></View>
          <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel="Favoritos" aria-pressed={onlyFavorites} onPress={() => setOnlyFavorites(value => !value)} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderWidth: 1, borderRadius: 10, borderColor: onlyFavorites ? t.accent : t.controlBorder, backgroundColor: onlyFavorites ? t.accentSoft : pressed ? t.backgroundSelected : t.backgroundElement })}><Star size={20} strokeWidth={1.75} color={onlyFavorites ? t.accent : t.textSecondary} fill={onlyFavorites ? t.accent : 'none'} /><Label size={13} bold>Favoritos</Label></Pressable>
        </View>
        {!!(search || muscle || category || onlyFavorites || status !== 'ativo') && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {!!muscle && <FilterChip label={muscle} remove={() => setMuscle('')} />}
          {!!category && <FilterChip label={category} remove={() => setCategory('')} />}
          {!!search && <FilterChip label={'Busca: ' + search} remove={() => setSearch('')} />}
          {onlyFavorites && <FilterChip label="Favoritos" remove={() => setOnlyFavorites(false)} />}
          {status !== 'ativo' && <FilterChip label="Arquivados" remove={() => setStatus('ativo')} />}
          <Button variant="secondary" onPress={() => { setSearch(''); setMuscle(''); setCategory(''); setStatus('ativo'); setOnlyFavorites(false); }}>Limpar filtros</Button>
        </View>}
        {filterPanel && <Dialog title={filterPanel === 'muscle' ? 'Grupos musculares' : 'Categorias'} onClose={() => setFilterPanel(null)}>
          <Field label={filterPanel === 'muscle' ? 'Filtrar grupo muscular' : 'Filtrar categoria'} value={filterPanel === 'muscle' ? muscle : category} onChangeText={filterPanel === 'muscle' ? setMuscle : setCategory} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[...new Set([...(filterPanel === 'muscle' ? muscleGroups : categories), ...(data ?? []).map(e => filterPanel === 'muscle' ? e.muscleGroup : e.category)])].filter(Boolean).sort().map(value => <Button key={value} variant="secondary" onPress={() => { if (filterPanel === 'muscle') setMuscle(value); else setCategory(value); setFilterPanel(null); }}>{value}</Button>)}</View>
        </Dialog>}
        {!select && <Choices label="Exercícios" value={status} onChange={setStatus} options={[{ value: 'ativo', label: 'Ativos' }, { value: 'arquivado', label: 'Arquivados' }]} />}
        <View accessibilityLiveRegion="polite"><Label muted size={12}>{visible?.length ?? 0} exercício(s){muscle ? ' · ' + muscle : ''}{category ? ' · ' + category : ''}</Label><Notice>{success}</Notice><Notice error>{error || favoriteError}</Notice></View>
        {loading && <Notice>Carregando exercícios…</Notice>}
        {error && <Button onPress={() => void reload()}>Tentar novamente</Button>}
        {!loading && !error && !visible?.length && <Empty title={onlyFavorites ? 'Nenhum favorito neste filtro' : data?.length ? 'Sem resultados na busca' : 'Você ainda não cadastrou exercícios.'} description={onlyFavorites ? 'Toque na estrela de um exercício para adicioná-lo aos favoritos ou ajuste os filtros.' : 'Cadastre um exercício ou ajuste os filtros.'} />}
        {visible?.map(exercise => <View key={exercise.id} testID={'library-exercise-' + exercise.id} {...(Platform.OS === 'web' ? { dataSet: { libraryCard: 'true' } } : {})} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 14, backgroundColor: t.backgroundElement, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', flexWrap: compact ? 'wrap' : 'nowrap', alignItems: 'center', gap: 12, padding: 12, minHeight: compact ? undefined : 96 }}>
            <Pressable {...studioWebProps} accessibilityRole="button" accessibilityLabel={(expanded.includes(exercise.id) ? 'Recolher' : 'Expandir') + ' exercício ' + exercise.name} aria-expanded={expanded.includes(exercise.id)} onPress={() => toggleExpanded(exercise.id)} style={({ pressed }) => ({ flex: 1, minWidth: compact ? '100%' : 0, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.75 : 1 })}>
              <View style={{ width: 88, height: 64, borderRadius: 10, backgroundColor: t.backgroundSelected, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><ExerciseThumbnail key={exercise.videoUrl + ':' + exercise.imageUrl} exercise={exercise} size={64} width={88} />{exerciseVideoSource(exercise.videoUrl) && <View testID={'library-play-' + exercise.id} pointerEvents="none" style={{ position: 'absolute', right: 4, bottom: 4, width: 23, height: 23, borderRadius: 12, borderWidth: 1, borderColor: t.controlBorder, backgroundColor: t.background, alignItems: 'center', justifyContent: 'center' }}><Play size={13} color={t.text} strokeWidth={1.75} /></View>}</View>
              <View style={{ flex: 1, minWidth: 0, gap: 7, borderLeftWidth: 2, borderLeftColor: t.accent, paddingLeft: 14 }}><Label bold size={15}>{exercise.name}</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{!!exercise.muscleGroup && <Badge contrast>{exercise.muscleGroup}</Badge>}<Badge contrast>{exercise.category}</Badge></View></View>
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10, flexGrow: compact ? 1 : 0, minWidth: 0 }}>
              <IconButton label={(isFavorite(exercise) ? 'Remover dos favoritos' : 'Favoritar exercício') + ' ' + exercise.name} disabled={savingFavorites.includes(exercise.id)} selected={isFavorite(exercise)} onPress={() => void saveFavorite(exercise)}><Star size={20} strokeWidth={1.75} color={isFavorite(exercise) ? t.accent : t.textSecondary} fill={isFavorite(exercise) ? t.accent : 'none'} /></IconButton>
              <IconButton label={'Ações do exercício ' + exercise.name} expanded={menu?.id === exercise.id} onPress={() => setMenu(exercise)}><Ellipsis size={20} color={t.textSecondary} strokeWidth={1.75} /></IconButton>
              {select && <PrescriptionAction icon={included.has(exercise.id) ? Check : Plus} title={included.has(exercise.id) ? 'Já incluído no treino' : selectionTitle} accent={!included.has(exercise.id)} disabled={selectionDisabled || included.has(exercise.id)} onPress={() => choose(exercise)} style={{ minWidth: compact ? undefined : 204, flex: compact ? 1 : undefined, paddingHorizontal: compact ? 10 : 18, ...(included.has(exercise.id) ? { borderColor: t.success, backgroundColor: t.successSoft } : {}) }} />}
            </View>
          </View>
          {expanded.includes(exercise.id) && <View style={{ padding: 16, borderTopWidth: 1, borderColor: t.border }}><ExerciseDetails exercise={exercise} /><View style={s.row}><PrescriptionAction icon={Pencil} title="Editar exercício" onPress={() => setEdit(exercise)} /><PrescriptionAction icon={Archive} title={exercise.status === 'ativo' ? 'Arquivar exercício' : 'Restaurar exercício'} onPress={() => setArchive(exercise)} /></View></View>}
        </View>)}
      </View>
      {menu && <Dialog title={'Ações: ' + menu.name} onClose={() => setMenu(null)}><View style={{ gap: 10 }}><PrescriptionAction icon={Eye} title="Visualizar detalhes" onPress={() => { setExpanded(current => current.includes(menu.id) ? current : [...current, menu.id]); setMenu(null); }} /><PrescriptionAction icon={Pencil} title="Editar exercício" onPress={() => { setEdit(menu); setMenu(null); }} /><PrescriptionAction icon={Archive} title={menu.status === 'ativo' ? 'Arquivar exercício' : 'Restaurar exercício'} onPress={() => { setArchive(menu); setMenu(null); }} /></View></Dialog>}
      {edit && edit !== "new" && <ExerciseEditDialog exercise={edit} exercises={data ?? []} close={() => setEdit(null)} done={() => {
            setEdit(null);
            void reload();
          }} />}
      {archive && (
        <Confirm
          title={
            archive.status === "ativo"
              ? "Arquivar exercício?"
              : "Restaurar exercício?"
          }
          description="As prescrições existentes serão preservadas."
          onClose={() => setArchive(null)}
          onConfirm={async () => {
            await api(`/exercises/${archive.id}`, "PUT", {
              ...archive,
              status: archive.status === "ativo" ? "arquivado" : "ativo",
            });
            setSuccess("Exercício atualizado.");
            await reload();
          }}
        />
      )}
    </View>
  );
}
