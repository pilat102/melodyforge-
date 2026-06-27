"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Play, Pause, Clock, Trash2 } from "lucide-react";
import type { MidiProject, MidiNote } from "@/lib/midi-types";

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

const NOTE_COLORS: Record<string, string> = {
  "#6366f1": "bg-indigo-500",
  "#ec4899": "bg-pink-500",
  "#f59e0b": "bg-amber-500",
  "#10b981": "bg-emerald-500",
  "#3b82f6": "bg-blue-500",
  "#8b5cf6": "bg-violet-500",
  "#f97316": "bg-orange-500",
  "#14b8a6": "bg-teal-500",
};

const LOW_NOTE = 36;
const HIGH_NOTE = 84;
const NOTE_RANGE = HIGH_NOTE - LOW_NOTE + 1;
const BEAT_WIDTH = 100;
const ROW_HEIGHT = 18;
const KEY_WIDTH = 48;
const HEADER_HEIGHT = 28;
const SNAP = 0.25;

function noteLabel(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[midi % 12]}${octave}`;
}

function formatTime(beats: number, bpm: number): string {
  const seconds = beats / (bpm / 60);
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

function deepCloneProject(p: MidiProject): MidiProject {
  return {
    ...p,
    tracks: p.tracks.map((t) => ({
      ...t,
      notes: t.notes.map((n) => ({ ...n })),
    })),
  };
}

export function PianoRollEditor({
  project,
  onProjectChange,
}: {
  project: MidiProject;
  onProjectChange: (p: MidiProject) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [playing, setPlaying] = useState(false);
  const [playPos, setPlayPos] = useState(0);
  const animRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedNoteIdx, setSelectedNoteIdx] = useState<number | null>(null);
  const [hoveredNote, setHoveredNote] = useState<string | null>(null);
  const [playMode, setPlayMode] = useState<"all" | "single">("all");

  const dragRef = useRef<{
    type: "move" | "resize";
    trackId: string;
    noteIndex: number;
    startX: number;
    startY: number;
    origNote: MidiNote;
  } | null>(null);

  const projectRef = useRef(project);
  const onProjectChangeRef = useRef(onProjectChange);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  useEffect(() => {
    onProjectChangeRef.current = onProjectChange;
  }, [onProjectChange]);

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  const updateNote = useCallback(
    (trackId: string, noteIndex: number, updates: Partial<MidiNote>) => {
      const newProject = deepCloneProject(projectRef.current);
      const track = newProject.tracks.find((t) => t.id === trackId);
      if (!track || noteIndex < 0 || noteIndex >= track.notes.length) return;
      track.notes[noteIndex] = { ...track.notes[noteIndex], ...updates };
      onProjectChangeRef.current(newProject);
    },
    []
  );

  const removeNote = useCallback((trackId: string, noteIndex: number) => {
    const newProject = deepCloneProject(projectRef.current);
    const track = newProject.tracks.find((t) => t.id === trackId);
    if (!track || noteIndex < 0 || noteIndex >= track.notes.length) return;
    track.notes.splice(noteIndex, 1);
    setSelectedNoteIdx(null);
    onProjectChangeRef.current(newProject);
  }, []);

  const addNote = useCallback(
    (trackId: string, note: number, startTime: number) => {
      const newProject = deepCloneProject(projectRef.current);
      const track = newProject.tracks.find((t) => t.id === trackId);
      if (!track) return;
      const newNote: MidiNote = {
        note: Math.round(note),
        startTime: snapToGrid(Math.max(0, startTime), SNAP),
        duration: 1,
        velocity: 100,
      };
      track.notes.push(newNote);
      track.notes.sort((a, b) => a.startTime - b.startTime);
      onProjectChangeRef.current(newProject);
    },
    []
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (drag.type === "move") {
        const newStart = snapToGrid(
          Math.max(0, drag.origNote.startTime + dx / BEAT_WIDTH),
          SNAP
        );
        const newNote = Math.max(
          LOW_NOTE,
          Math.min(HIGH_NOTE, Math.round(drag.origNote.note - dy / ROW_HEIGHT))
        );
        updateNote(drag.trackId, drag.noteIndex, {
          startTime: newStart,
          note: newNote,
        });
      } else {
        const newDuration = snapToGrid(
          Math.max(SNAP, drag.origNote.duration + dx / BEAT_WIDTH),
          SNAP
        );
        updateNote(drag.trackId, drag.noteIndex, {
          duration: newDuration,
        });
      }
    },
    [updateNote]
  );

  const stableMouseUpRef = useRef<(e: MouseEvent) => void>(() => {});

  const stableMouseUp = useCallback((e: MouseEvent) => {
    stableMouseUpRef.current(e);
  }, []);

  useEffect(() => {
    stableMouseUpRef.current = (_e: MouseEvent) => {
      dragRef.current = null;
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", stableMouseUp);
    };
  }, [handleMouseMove, stableMouseUp]);

  const scheduleAudio = useCallback(
    (ctx: AudioContext) => {
      const beatDuration = 60 / project.bpm;
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.15;
      masterGain.connect(ctx.destination);

      for (const track of project.tracks) {
        if (
          playMode === "single" &&
          selectedTrackId &&
          track.id !== selectedTrackId
        )
          continue;

        for (const note of track.notes) {
          const noteStart = ctx.currentTime + note.startTime * beatDuration;
          const noteEnd = noteStart + note.duration * beatDuration;

          const osc = ctx.createOscillator();
          const noteGain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = 440 * Math.pow(2, (note.note - 69) / 12);
          noteGain.gain.setValueAtTime(0, noteStart);
          noteGain.gain.linearRampToValueAtTime(
            (note.velocity / 127) * 0.4,
            noteStart + 0.01
          );
          noteGain.gain.setValueAtTime(
            (note.velocity / 127) * 0.4,
            noteEnd - 0.02
          );
          noteGain.gain.linearRampToValueAtTime(0, noteEnd);

          osc.connect(noteGain);
          noteGain.connect(masterGain);
          osc.start(noteStart);
          osc.stop(noteEnd);
        }
      }
    },
    [project, playMode, selectedTrackId]
  );

  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } else {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      startTimeRef.current = performance.now();
      setPlaying(true);
      scheduleAudio(ctx);

      const animate = (now: number) => {
        const elapsed = (now - startTimeRef.current) / 1000;
        const beats = (elapsed * project.bpm) / 60;
        if (beats >= project.duration) {
          setPlaying(false);
          setPlayPos(0);
          if (audioCtxRef.current) {
            audioCtxRef.current.close();
            audioCtxRef.current = null;
          }
          return;
        }
        setPlayPos(beats);
        animRef.current = requestAnimationFrame(animate);
      };
      animRef.current = requestAnimationFrame(animate);
    }
  }, [playing, project.bpm, project.duration, scheduleAudio]);

  const handleNoteMouseDown = useCallback(
    (trackId: string, noteIndex: number, e: React.MouseEvent) => {
      e.stopPropagation();
      setSelectedNoteIdx(noteIndex);
      setSelectedTrackId(trackId);

      if (e.button !== 0) return;

      const track = project.tracks.find((t) => t.id === trackId);
      const note = track?.notes[noteIndex];
      if (!note) return;

      dragRef.current = {
        type: "move",
        trackId,
        noteIndex,
        startX: e.clientX,
        startY: e.clientY,
        origNote: { ...note },
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", stableMouseUp);
    },
    [project.tracks, handleMouseMove, stableMouseUp]
  );

  const handleResizeMouseDown = useCallback(
    (trackId: string, noteIndex: number, e: React.MouseEvent) => {
      e.stopPropagation();
      if (e.button !== 0) return;

      const track = project.tracks.find((t) => t.id === trackId);
      const note = track?.notes[noteIndex];
      if (!note) return;

      dragRef.current = {
        type: "resize",
        trackId,
        noteIndex,
        startX: e.clientX,
        startY: e.clientY,
        origNote: { ...note },
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", stableMouseUp);
    },
    [project.tracks, handleMouseMove, stableMouseUp]
  );

  const handleGridDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = e.clientX - rect.left + (scrollRef.current?.scrollLeft || 0);
      const y = e.clientY - rect.top;

      const clickBeat = (x - KEY_WIDTH - 4) / BEAT_WIDTH;
      const clickMidi =
        HIGH_NOTE - Math.floor((y - HEADER_HEIGHT) / ROW_HEIGHT);

      if (clickBeat < 0 || clickBeat >= project.duration) return;
      if (clickMidi < LOW_NOTE || clickMidi > HIGH_NOTE) return;

      const targetTrack = selectedTrackId || project.tracks[0]?.id;
      if (!targetTrack) return;

      addNote(targetTrack, clickMidi, clickBeat);
      toast.success("Нота добавлена");
    },
    [project.duration, selectedTrackId, project.tracks, addNote]
  );

  const handleGridClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-note-area]")) return;
    if (target.closest("[data-resize-handle]")) return;
    setSelectedNoteIdx(null);
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (selectedNoteIdx === null || !selectedTrackId) return;
    const track = project.tracks.find((t) => t.id === selectedTrackId);
    if (!track) return;
    const note = track.notes[selectedNoteIdx];
    if (!note) return;
    removeNote(selectedTrackId, selectedNoteIdx);
    toast.success("Нота удалена");
  }, [selectedNoteIdx, selectedTrackId, project.tracks, removeNote]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        handleDeleteSelected();
      }
      if (e.key === "Escape") {
        setSelectedNoteIdx(null);
      }
    },
    [handleDeleteSelected]
  );

  const handleTrackLegendClick = useCallback((trackId: string) => {
    setSelectedTrackId((prev) => (prev === trackId ? null : trackId));
    setPlayMode("single");
  }, []);

  const handlePlayAllClick = useCallback(() => {
    setPlayMode("all");
    setSelectedTrackId(null);
  }, []);

  return (
    <div
      ref={containerRef}
      className="space-y-4 outline-none"
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Transport */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={togglePlay}
          className="h-8 w-8 p-0"
        >
          {playing ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </Button>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span>
            {formatTime(playPos, project.bpm)} /{" "}
            {formatTime(project.duration, project.bpm)}
          </span>
        </div>
        <Badge variant="outline" className="text-xs">
          {project.bpm} BPM
        </Badge>

        {/* Track legend */}
        <div className="flex items-center gap-1 ml-2">
          <button
            onClick={handlePlayAllClick}
            className={`text-xs px-2 py-0.5 rounded transition-colors ${
              playMode === "all"
                ? "bg-primary/20 text-primary font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Все
          </button>
          {project.tracks.map((t) => (
            <button
              key={t.id}
              onClick={() => handleTrackLegendClick(t.id)}
              className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded transition-colors ${
                selectedTrackId === t.id && playMode === "single"
                  ? "bg-primary/10 font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <div
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: t.color }}
              />
              <span>{t.name}</span>
            </button>
          ))}
        </div>

        <div className="flex-1" />

        {selectedNoteIdx !== null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDeleteSelected}
            className="h-8 text-destructive hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Удалить
          </Button>
        )}
      </div>

      {/* Piano roll grid */}
      <div className="relative overflow-hidden rounded-lg border">
        {playing && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-primary z-10 pointer-events-none shadow-[0_0_6px_rgba(99,102,241,0.6)]"
            style={{
              left: `${KEY_WIDTH + 4 + playPos * BEAT_WIDTH}px`,
            }}
          />
        )}
        <div ref={scrollRef} className="overflow-auto max-h-[500px]">
          <div
            ref={gridRef}
            className="relative select-none"
            style={{
              width: `${KEY_WIDTH + project.duration * BEAT_WIDTH + 16}px`,
              height: `${NOTE_RANGE * ROW_HEIGHT + HEADER_HEIGHT}px`,
            }}
            onDoubleClick={handleGridDoubleClick}
            onClick={handleGridClick}
          >
            {/* Beat grid lines */}
            {Array.from({ length: Math.ceil(project.duration) + 1 }).map(
              (_, b) => (
                <div
                  key={`beat-${b}`}
                  className="absolute top-0 bottom-0 border-l border-border/40"
                  style={{
                    left: `${KEY_WIDTH + 4 + b * BEAT_WIDTH}px`,
                  }}
                />
              )
            )}

            {/* Sub-beat grid (1/4) */}
            {Array.from({
              length: Math.ceil(project.duration) * 4,
            }).map((_, sb) => {
              const beatNum = (sb + 1) * 0.25;
              if (beatNum % 1 === 0) return null;
              return (
                <div
                  key={`sub-${sb}`}
                  className="absolute top-0 bottom-0 border-l border-border/8"
                  style={{
                    left: `${KEY_WIDTH + 4 + beatNum * BEAT_WIDTH}px`,
                  }}
                />
              );
            })}

            {/* Beat labels */}
            {Array.from({ length: Math.ceil(project.duration) + 1 }).map(
              (_, b) => (
                <div
                  key={`blabel-${b}`}
                  className="absolute text-[10px] text-muted-foreground select-none"
                  style={{
                    left: `${KEY_WIDTH + 6 + b * BEAT_WIDTH}px`,
                    top: "4px",
                  }}
                >
                  {b + 1}
                </div>
              )
            )}

            {/* Note rows */}
            {Array.from({ length: NOTE_RANGE }).map((_, i) => {
              const midi = HIGH_NOTE - i;
              const isBlack = NOTE_NAMES[midi % 12].includes("#");
              return (
                <div
                  key={`row-${midi}`}
                  className={`absolute left-0 right-0 border-t ${
                    isBlack ? "border-border/20" : "border-border/40"
                  } ${i % 2 === 0 ? "bg-muted/20" : ""}`}
                  style={{
                    top: `${HEADER_HEIGHT + i * ROW_HEIGHT}px`,
                    height: `${ROW_HEIGHT}px`,
                  }}
                >
                  <div
                    className={`absolute left-0 text-[10px] leading-none truncate pl-1 select-none ${
                      midi % 12 === 0
                        ? "font-semibold text-foreground/70"
                        : "text-muted-foreground/50"
                    }`}
                    style={{
                      top: "2px",
                      width: `${KEY_WIDTH}px`,
                    }}
                  >
                    {noteLabel(midi)}
                  </div>
                </div>
              );
            })}

            {/* Notes */}
            {project.tracks.map((track) =>
              track.notes.map((note, ni) => {
                const y = HEADER_HEIGHT + (HIGH_NOTE - note.note) * ROW_HEIGHT;
                const x = KEY_WIDTH + 4 + note.startTime * BEAT_WIDTH;
                const w = Math.max(4, note.duration * BEAT_WIDTH);
                const colorClass = NOTE_COLORS[track.color] || "bg-primary";
                const isSelected =
                  selectedNoteIdx === ni && selectedTrackId === track.id;
                const isHovered = hoveredNote === `${track.id}-${ni}`;

                return (
                  <div key={`${track.id}-${ni}`} data-note-area>
                    <div
                      className={`absolute rounded-sm ${colorClass} ${
                        isSelected
                          ? "ring-2 ring-white/60 z-20 opacity-100"
                          : "opacity-80"
                      } ${
                        isHovered && !isSelected ? "opacity-100 z-10" : ""
                      } cursor-grab active:cursor-grabbing`}
                      style={{
                        top: `${y}px`,
                        left: `${x}px`,
                        width: `${w}px`,
                        height: `${ROW_HEIGHT - 2}px`,
                      }}
                      title={`${track.name}: ${noteLabel(note.note)}`}
                      onMouseDown={(e) => handleNoteMouseDown(track.id, ni, e)}
                      onMouseEnter={() => setHoveredNote(`${track.id}-${ni}`)}
                      onMouseLeave={() => setHoveredNote(null)}
                    />
                    {w > 12 && (
                      <div
                        data-resize-handle
                        className={`absolute cursor-ew-resize ${
                          isSelected || isHovered ? "opacity-100" : "opacity-0"
                        } transition-opacity`}
                        style={{
                          top: `${y}px`,
                          left: `${x + w - 6}px`,
                          width: "6px",
                          height: `${ROW_HEIGHT - 2}px`,
                        }}
                        onMouseDown={(e) =>
                          handleResizeMouseDown(track.id, ni, e)
                        }
                      />
                    )}
                    {isSelected && (
                      <div
                        className="absolute pointer-events-none"
                        style={{
                          top: `${y - 16}px`,
                          left: `${x}px`,
                        }}
                      >
                        <span className="text-[10px] bg-background/80 px-1 rounded text-foreground whitespace-nowrap">
                          {noteLabel(note.note)} · {note.duration.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
