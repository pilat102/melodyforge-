"use client";

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Download, Loader2, Music, FileAudio } from "lucide-react";
import type { MidiProject } from "@/lib/midi-types";
import { exportMidi, downloadMidi } from "@/lib/midi-export";
import { downloadWav, exportWav } from "@/lib/audio-export";

export function ExportDialog({ project }: { project: MidiProject }) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(project.tracks.map((t) => t.id))
  );
  const [exporting, setExporting] = useState<"midi" | "wav" | null>(null);

  const allSelected = selectedIds.size === project.tracks.length;

  const handleToggleAll = useCallback(
    (checked: boolean) => {
      if (checked) {
        setSelectedIds(new Set(project.tracks.map((t) => t.id)));
      } else {
        setSelectedIds(new Set());
      }
    },
    [project.tracks]
  );

  const handleToggleTrack = useCallback((trackId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(trackId);
      } else {
        next.delete(trackId);
      }
      return next;
    });
  }, []);

  const handleExportMidi = useCallback(async () => {
    if (selectedIds.size === 0) {
      toast.error("Выберите хотя бы одну дорожку");
      return;
    }
    setExporting("midi");
    try {
      const data = exportMidi(project, selectedIds);
      const trackCount = selectedIds.size;
      downloadMidi(data, `melodyforge-${trackCount}tracks.mid`);
      toast.success("MIDI-файл сохранён");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка экспорта MIDI");
    } finally {
      setExporting(null);
    }
  }, [project, selectedIds]);

  const handleExportWav = useCallback(async () => {
    if (selectedIds.size === 0) {
      toast.error("Выберите хотя бы одну дорожку");
      return;
    }
    setExporting("wav");
    const toastId = toast.loading("Рендерим аудио…");
    try {
      const data = await exportWav(project, selectedIds);
      const trackCount = selectedIds.size;
      downloadWav(data, `melodyforge-${trackCount}tracks.wav`);
      toast.success("WAV-файл сохранён", { id: toastId });
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка экспорта WAV", {
        id: toastId,
      });
    } finally {
      setExporting(null);
    }
  }, [project, selectedIds]);

  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      setOpen(newOpen);
      if (newOpen) {
        setSelectedIds(new Set(project.tracks.map((t) => t.id)));
      }
    },
    [project.tracks]
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Download className="size-4" />
        Экспорт
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Экспорт проекта</DialogTitle>
          <DialogDescription>
            Выберите дорожки для экспорта в MIDI или WAV
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <label className="flex items-center gap-3 rounded-lg border p-3 cursor-pointer hover:bg-muted/50 transition-colors">
            <Checkbox checked={allSelected} onCheckedChange={handleToggleAll} />
            <span className="text-sm font-medium">Все дорожки</span>
          </label>
          <div className="space-y-1">
            {project.tracks.map((track) => (
              <label
                key={track.id}
                className="flex items-center gap-3 rounded-lg border p-3 cursor-pointer hover:bg-muted/50 transition-colors"
              >
                <Checkbox
                  checked={selectedIds.has(track.id)}
                  onCheckedChange={(checked) =>
                    handleToggleTrack(track.id, checked === true)
                  }
                />
                <div
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: track.color }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">
                    {track.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {track.notes.length} нот · {track.instrument}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleExportMidi}
            disabled={exporting !== null || selectedIds.size === 0}
          >
            {exporting === "midi" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Music className="size-4" />
            )}
            Экспорт в MIDI
          </Button>
          <Button
            onClick={handleExportWav}
            disabled={exporting !== null || selectedIds.size === 0}
          >
            {exporting === "wav" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileAudio className="size-4" />
            )}
            Экспорт в WAV
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
