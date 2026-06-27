"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Upload,
  Music,
  Loader2,
  AlertCircle,
  Sparkles,
  Mic,
} from "lucide-react";
import type { MidiProject, MidiTrack } from "@/lib/midi-types";
import { parseMidiFile } from "@/lib/midi-parser";
import { PianoRollEditor } from "@/components/piano-roll-editor";
import { ExportDialog } from "@/components/export-dialog";

const EXAMPLE_LYRICS = `[Куплет 1]
В этом городе ночном
Мы танцуем под дождём
Огоньки вдали горят
Сердце бьётся вновь и вновь

[Припев]
Мы летим выше облаков
Нам не нужно лишних слов
Музыка звучит внутри
Мы с тобой до зари

[Куплет 2]
Ветер гонит облака
Наша песня так легка
Каждый миг как будто сон
Я в тебя влюблён`;

const VOICE_TYPES = [
  { value: "male", label: "Мужской" },
  { value: "female", label: "Женский" },
];

const SINGING_STYLES = [
  { value: "normal", label: "Обычный" },
  { value: "legato", label: "Легато (плавный)" },
  { value: "staccato", label: "Стаккато (отрывистый)" },
];

function TrackList({ tracks }: { tracks: MidiTrack[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {tracks.map((track) => (
        <div
          key={track.id}
          className="flex items-center gap-3 rounded-lg border p-3"
        >
          <div
            className="h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: track.color }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{track.name}</div>
            <div className="text-xs text-muted-foreground">
              {track.notes.length} нот · {track.instrument}
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0 text-xs">
            {track.instrument}
          </Badge>
        </div>
      ))}
    </div>
  );
}

export function MidiUploadForm() {
  const [project, setProject] = useState<MidiProject | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [lyrics, setLyrics] = useState("");
  const [voiceType, setVoiceType] = useState("male");
  const [singingStyle, setSingingStyle] = useState("normal");
  const [isParsing, setIsParsing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !file.name.toLowerCase().endsWith(".mid") &&
      !file.name.toLowerCase().endsWith(".midi")
    ) {
      toast.error("Пожалуйста, выберите MIDI-файл (.mid или .midi)");
      return;
    }

    setIsParsing(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const parsedProject = parseMidiFile(arrayBuffer);
      setProject(parsedProject);
      setFileName(file.name);
      toast.success(
        `Загружено ${parsedProject.tracks.length} дорожек, ${parsedProject.bpm} BPM`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Ошибка при разборе MIDI-файла"
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleGenerateVocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lyrics.trim()) {
      toast.error("Введите текст песни");
      return;
    }
    if (!project) {
      toast.error("Сначала загрузите MIDI-файл");
      return;
    }

    setIsLoading(true);
    const toastId = toast.loading("Генерируем вокал под треки…");
    try {
      const response = await fetch("/api/generate-vocal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lyrics: lyrics.trim(),
          voiceType,
          singingStyle,
          bpm: project.bpm,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        toast.error(err.error || "Ошибка генерации вокала", { id: toastId });
        return;
      }

      const data = await response.json();
      const vocalProject: MidiProject = data.project;
      const vocalTrack = vocalProject.tracks[0];

      const updatedTrack: MidiTrack = {
        ...vocalTrack,
        id: "track-vocal-overlay",
      };

      const updatedProject: MidiProject = {
        ...project,
        tracks: [...project.tracks, updatedTrack],
        duration: Math.max(project.duration, vocalProject.duration),
      };

      setProject(updatedProject);
      toast.success("Вокал сгенерирован!", { id: toastId });
    } catch {
      toast.error("Ошибка соединения", { id: toastId });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExampleLyrics = () => {
    setLyrics(EXAMPLE_LYRICS);
  };

  return (
    <div className="space-y-8">
      <Card className="overflow-hidden">
        <CardHeader className="bg-muted/30 pb-4">
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Загрузка MIDI-треков</CardTitle>
          </div>
          <CardDescription>
            Загрузите MIDI-файл со своими инструментальными дорожками, введите
            текст — приложение создаст вокальную партию под ваш трек
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">MIDI-файл</label>
              <div className="flex items-center gap-3">
                <Input
                  type="file"
                  accept=".mid,.midi"
                  onChange={handleFileUpload}
                  disabled={isParsing}
                  className="h-11 cursor-pointer file:cursor-pointer"
                />
                {isParsing && (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-muted-foreground" />
                )}
              </div>
              {fileName && (
                <p className="text-xs text-muted-foreground">
                  Загружен: {fileName}
                </p>
              )}
            </div>

            {project && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Music className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">
                    Загруженные дорожки
                  </span>
                  <Badge variant="outline" className="ml-auto text-xs">
                    {project.bpm} BPM · {project.duration} тактов
                  </Badge>
                </div>
                <TrackList tracks={project.tracks} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {project && (
        <>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight">
                Редактор дорожек
              </h2>
              <div className="ml-auto">
                <ExportDialog project={project} />
              </div>
            </div>
            <PianoRollEditor project={project} onProjectChange={setProject} />
          </div>

          <Card className="overflow-hidden">
            <CardHeader className="bg-muted/30 pb-4">
              <div className="flex items-center gap-2">
                <Mic className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Наложение вокала</CardTitle>
              </div>
              <CardDescription>
                Введите текст песни — вокальная партия будет синхронизирована по
                темпу ({project.bpm} BPM) с загруженными треками
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleGenerateVocal} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Текст песни</label>
                  <textarea
                    value={lyrics}
                    onChange={(e) => setLyrics(e.target.value)}
                    placeholder="Введите текст песни. Используйте [Куплет 1], [Припев], [Бридж] для разделения на секции..."
                    className="flex min-h-[140px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isLoading}
                    required
                  />
                  <button
                    type="button"
                    onClick={handleExampleLyrics}
                    className="rounded-full border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted transition-colors"
                  >
                    Загрузить пример
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Тип голоса</label>
                    <select
                      value={voiceType}
                      onChange={(e) => setVoiceType(e.target.value)}
                      disabled={isLoading}
                      className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {VOICE_TYPES.map((vt) => (
                        <option key={vt.value} value={vt.value}>
                          {vt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Стиль пения</label>
                    <select
                      value={singingStyle}
                      onChange={(e) => setSingingStyle(e.target.value)}
                      disabled={isLoading}
                      className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {SINGING_STYLES.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="h-11 px-6"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Генерация…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Сгенерировать вокал под треки
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </>
      )}

      {!project && !isParsing && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <AlertCircle className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <p className="text-muted-foreground font-medium">
              MIDI-файл ещё не загружен
            </p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Загрузите MIDI-файл со своими инструментальными треками, чтобы
              начать работу
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
