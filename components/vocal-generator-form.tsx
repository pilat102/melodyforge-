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
import { Mic, Music, Loader2, AlertCircle, Sparkles } from "lucide-react";
import type { MidiProject, MidiTrack } from "@/lib/midi-types";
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

function VocalTrackList({ tracks }: { tracks: MidiTrack[] }) {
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
              {track.notes.length} нот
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

export function VocalGeneratorForm() {
  const [lyrics, setLyrics] = useState("");
  const [voiceType, setVoiceType] = useState("male");
  const [singingStyle, setSingingStyle] = useState("normal");
  const [bpm, setBpm] = useState(100);
  const [isLoading, setIsLoading] = useState(false);
  const [project, setProject] = useState<MidiProject | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lyrics.trim()) {
      toast.error("Введите текст песни");
      return;
    }

    setIsLoading(true);
    const toastId = toast.loading("Генерируем вокал…");
    try {
      const response = await fetch("/api/generate-vocal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lyrics: lyrics.trim(),
          voiceType,
          singingStyle,
          bpm,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        toast.error(err.error || "Ошибка генерации вокала", { id: toastId });
        return;
      }

      const data = await response.json();
      setProject(data.project);
      toast.success("Вокал сгенерирован!", { id: toastId });
    } catch {
      toast.error("Ошибка соединения", { id: toastId });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExampleClick = () => {
    setLyrics(EXAMPLE_LYRICS);
  };

  return (
    <div className="space-y-8">
      {/* Form */}
      <Card className="overflow-hidden">
        <CardHeader className="bg-muted/30 pb-4">
          <div className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Генерация вокала</CardTitle>
          </div>
          <CardDescription>
            Введи текст песни, выбери тип голоса и стиль пения — приложение
            создаст вокальную MIDI-дорожку
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Текст песни</label>
              <textarea
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                placeholder="Введите текст песни. Используйте [Куплет 1], [Припев], [Бридж] для разделения на секции..."
                className="flex min-h-[160px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isLoading}
                required
              />
              <button
                type="button"
                onClick={handleExampleClick}
                className="rounded-full border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted transition-colors"
              >
                Загрузить пример
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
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

              <div className="space-y-2">
                <label className="text-sm font-medium">BPM (темп)</label>
                <Input
                  type="number"
                  min={40}
                  max={240}
                  value={bpm}
                  onChange={(e) =>
                    setBpm(
                      Math.max(
                        40,
                        Math.min(240, parseInt(e.target.value) || 100)
                      )
                    )
                  }
                  disabled={isLoading}
                  className="h-11"
                />
              </div>
            </div>

            <Button type="submit" disabled={isLoading} className="h-11 px-6">
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Генерация…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Сгенерировать вокал
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Loading state */}
      {isLoading && !project && (
        <Card>
          <CardContent className="py-16 text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
            </div>
            <p className="text-muted-foreground font-medium">
              Генерируем вокал…
            </p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Анализируем текст и создаём вокальную мелодию
            </p>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {project && (
        <>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Music className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold tracking-tight">
                Сгенерированная дорожка
              </h2>
              <div className="ml-auto flex items-center gap-2">
                <ExportDialog project={project} />
                <Badge variant="outline">
                  {project.bpm} BPM · {project.duration} тактов
                </Badge>
              </div>
            </div>
            <VocalTrackList tracks={project.tracks} />
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Редактор дорожек
            </h2>
            <PianoRollEditor project={project} onProjectChange={setProject} />
          </div>
        </>
      )}

      {/* Empty state */}
      {!project && !isLoading && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <AlertCircle className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <p className="text-muted-foreground font-medium">
              Вокал ещё не сгенерирован
            </p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Введите текст песни, выберите настройки голоса и нажмите
              «Сгенерировать вокал»
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
