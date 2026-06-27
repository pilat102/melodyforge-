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
import { Sparkles, Music, Loader2, AlertCircle } from "lucide-react";
import type { MidiProject, MidiTrack } from "@/lib/midi-types";
import { PianoRollEditor } from "@/components/piano-roll-editor";
import { ExportDialog } from "@/components/export-dialog";

const EXAMPLE_DESCRIPTIONS = [
  "Энергичный рок с тяжёлыми гитарами, быстрый темп 140 BPM",
  "Спокойная фортепианная мелодия, грустное настроение, 80 BPM",
  "Электронная танцевальная музыка с синтезатором, 128 BPM",
  "Джазовая композиция с саксофоном и контрабасом, расслабленная",
  "Lo-fi бит с мягким пианино и тёплым басом, 85 BPM",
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

export function MidiGeneratorForm() {
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(8);
  const [isLoading, setIsLoading] = useState(false);
  const [project, setProject] = useState<MidiProject | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      toast.error("Введите описание трека");
      return;
    }

    setIsLoading(true);
    const toastId = toast.loading("Генерируем MIDI…");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: description.trim(), duration }),
      });

      if (!response.ok) {
        const err = await response.json();
        toast.error(err.error || "Ошибка генерации", { id: toastId });
        return;
      }

      const data = await response.json();
      setProject(data.project);
      toast.success("MIDI сгенерирован!", { id: toastId });
    } catch {
      toast.error("Ошибка соединения", { id: toastId });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setDescription(example);
  };

  return (
    <div className="space-y-8">
      {/* Form */}
      <Card className="overflow-hidden">
        <CardHeader className="bg-muted/30 pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Генерация MIDI</CardTitle>
          </div>
          <CardDescription>
            Опиши жанр, настроение, темп и инструменты — ИИ создаст MIDI-дорожку
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Описание трека</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Например: Энергичная электронная музыка, 128 BPM, синтезатор и бас"
                className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isLoading}
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_DESCRIPTIONS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => handleExampleClick(ex)}
                    className="rounded-full border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted transition-colors truncate max-w-[200px]"
                  >
                    {ex.length > 40 ? ex.slice(0, 40) + "…" : ex}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                Длительность (такты)
              </label>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  min={1}
                  max={64}
                  value={duration}
                  onChange={(e) =>
                    setDuration(
                      Math.max(1, Math.min(64, parseInt(e.target.value) || 1))
                    )
                  }
                  disabled={isLoading}
                  className="h-11 w-24"
                />
                <span className="text-sm text-muted-foreground">
                  1 такт ≈ 2 секунды при 120 BPM
                </span>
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
                  Сгенерировать
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Result */}
      {isLoading && !project && (
        <Card>
          <CardContent className="py-16 text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
            </div>
            <p className="text-muted-foreground font-medium">
              Генерируем MIDI…
            </p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Анализируем описание и создаём инструментальные партии
            </p>
          </CardContent>
        </Card>
      )}

      {project && (
        <>
          {/* Track summary */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Music className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold tracking-tight">
                Сгенерированные дорожки
              </h2>
              <div className="ml-auto flex items-center gap-2">
                <ExportDialog project={project} />
                <Badge variant="outline">
                  {project.bpm} BPM · {project.duration} тактов
                </Badge>
              </div>
            </div>
            <TrackList tracks={project.tracks} />
          </div>

          {/* Piano Roll */}
          <div className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Редактор дорожек
            </h2>
            <PianoRollEditor project={project} onProjectChange={setProject} />
          </div>
        </>
      )}

      {!project && !isLoading && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <AlertCircle className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <p className="text-muted-foreground font-medium">
              MIDI ещё не сгенерирован
            </p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Опишите желаемый трек, выберите длительность и нажмите
              «Сгенерировать»
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
