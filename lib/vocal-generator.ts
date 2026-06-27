import type { MidiNote, MidiTrack, MidiProject } from "./midi-types";

interface VocalSection {
  type: "verse" | "chorus" | "bridge" | "intro" | "outro" | "other";
  lines: string[];
}

interface VocalFeatures {
  bpm: number;
  baseOctave: number;
  noteDensity: number;
  noteLength: number;
  pitchVariation: number;
  velocityBase: number;
}

const SCALE_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const SCALE_MINOR = [0, 2, 3, 5, 7, 8, 10];

const VOICE_CONFIGS: Record<string, { baseOctave: number; range: number }> = {
  male: { baseOctave: 3, range: 14 },
  female: { baseOctave: 4, range: 14 },
};

const STYLE_CONFIGS: Record<
  string,
  { noteLength: number; density: number; pitchVariation: number }
> = {
  legato: { noteLength: 0.9, density: 0.5, pitchVariation: 0.3 },
  staccato: { noteLength: 0.3, density: 0.8, pitchVariation: 0.6 },
  normal: { noteLength: 0.6, density: 0.6, pitchVariation: 0.5 },
};

const SECTION_ENERGY: Record<string, number> = {
  verse: 0.4,
  chorus: 0.9,
  bridge: 0.5,
  intro: 0.3,
  outro: 0.2,
  other: 0.5,
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function parseLyrics(lyrics: string): VocalSection[] {
  const lines = lyrics.split("\n");
  const sections: VocalSection[] = [];
  let currentType: VocalSection["type"] = "verse";
  let currentLines: string[] = [];

  const sectionPattern = /\[(.+?)\]/;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const match = trimmed.match(sectionPattern);
    if (match) {
      if (currentLines.length > 0) {
        sections.push({ type: currentType, lines: currentLines });
        currentLines = [];
      }
      const label = match[1].toLowerCase();
      if (label.includes("куплет") || label.includes("verse")) {
        currentType = "verse";
      } else if (
        label.includes("припев") ||
        label.includes("chorus") ||
        label.includes("hook")
      ) {
        currentType = "chorus";
      } else if (label.includes("бридж") || label.includes("bridge")) {
        currentType = "bridge";
      } else if (label.includes("интро") || label.includes("intro")) {
        currentType = "intro";
      } else if (label.includes("аутро") || label.includes("outro")) {
        currentType = "outro";
      } else {
        currentType = "other";
      }
    } else {
      currentLines.push(trimmed);
    }
  }

  if (currentLines.length > 0) {
    sections.push({ type: currentType, lines: currentLines });
  }

  if (sections.length === 0) {
    const allLines = lines
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.match(sectionPattern));
    if (allLines.length > 0) {
      sections.push({ type: "verse", lines: allLines });
    }
  }

  return sections;
}

function getFeatures(
  sectionType: VocalSection["type"],
  voiceType: string,
  singingStyle: string,
  bpm: number
): VocalFeatures {
  const voice = VOICE_CONFIGS[voiceType] || VOICE_CONFIGS.male;
  const style = STYLE_CONFIGS[singingStyle] || STYLE_CONFIGS.normal;
  const energy = SECTION_ENERGY[sectionType] || 0.5;

  return {
    bpm,
    baseOctave: voice.baseOctave + (energy > 0.7 ? 1 : 0),
    noteDensity: style.density * (0.8 + energy * 0.4),
    noteLength: style.noteLength * (0.7 + energy * 0.6),
    pitchVariation: style.pitchVariation * (0.5 + energy * 0.8),
    velocityBase: Math.round(50 + energy * 50),
  };
}

function scaleNoteIndex(scale: number[], root: number, index: number): number {
  const octave = Math.floor(index / scale.length);
  const idx = ((index % scale.length) + scale.length) % scale.length;
  return root + scale[idx] + octave * 12;
}

function generateVocalNotes(
  section: VocalSection,
  features: VocalFeatures,
  sectionIndex: number,
  beatOffset: number
): { notes: MidiNote[]; nextBeat: number } {
  const notes: MidiNote[] = [];
  const scale =
    section.type === "chorus" || section.type === "other"
      ? SCALE_MAJOR
      : SCALE_MINOR;
  const root = 48 + features.baseOctave * 12;
  let currentBeat = beatOffset;

  for (let li = 0; li < section.lines.length; li++) {
    const line = section.lines[li];
    const words = line.split(/\s+/).filter((w) => w.length > 0);
    if (words.length === 0) continue;

    const lineDuration = Math.max(4, words.length * 0.75 + 2);
    const noteDuration = lineDuration / words.length;

    for (let wi = 0; wi < words.length; wi++) {
      const syllableCount = Math.max(1, Math.ceil(words[wi].length / 4));
      const notesForWord = syllableCount;

      for (let si = 0; si < notesForWord; si++) {
        if (Math.random() > features.noteDensity) continue;

        const phraseProgress = wi / words.length;
        const direction =
          phraseProgress < 0.3
            ? 1
            : phraseProgress < 0.7
              ? Math.random() > 0.5
                ? 1
                : -1
              : -1;
        const leap =
          Math.random() < features.pitchVariation ? randomInt(1, 3) : 0;
        const baseIdx =
          (sectionIndex * 3 + li * 2 + wi) * direction +
          leap +
          randomInt(-1, 1);
        const noteNumber = clamp(scaleNoteIndex(scale, root, baseIdx), 48, 96);

        const dur = noteDuration * features.noteLength * (si === 0 ? 1.2 : 0.6);
        const vel = clamp(features.velocityBase + randomInt(-10, 15), 30, 110);

        notes.push({
          note: noteNumber,
          startTime: currentBeat + (wi * noteDuration) / notesForWord,
          duration: Math.max(0.125, dur),
          velocity: vel,
        });
      }
    }

    currentBeat += lineDuration;
  }

  return { notes, nextBeat: currentBeat };
}

const VOCAL_TRACK_COLORS = [
  "#a78bfa",
  "#f472b6",
  "#60a5fa",
  "#34d399",
  "#fbbf24",
  "#94a3b8",
];

export function generateVocalProject(
  lyrics: string,
  voiceType: string,
  singingStyle: string,
  bpm: number
): MidiProject {
  const sections = parseLyrics(lyrics);
  const allNotes: MidiNote[] = [];
  let beatOffset = 0;

  for (let si = 0; si < sections.length; si++) {
    const section = sections[si];
    const features = getFeatures(section.type, voiceType, singingStyle, bpm);
    const result = generateVocalNotes(section, features, si, beatOffset);
    allNotes.push(...result.notes);
    beatOffset = result.nextBeat + 2;
  }

  if (allNotes.length === 0) {
    allNotes.push({
      note: 60,
      startTime: 0,
      duration: 4,
      velocity: 80,
    });
  }

  const colorIndex = randomInt(0, VOCAL_TRACK_COLORS.length - 1);
  const track: MidiTrack = {
    id: "track-vocal",
    name: "Вокал",
    instrument: "Voice",
    program: 54,
    notes: allNotes,
    color: VOCAL_TRACK_COLORS[colorIndex],
  };

  return {
    tracks: [track],
    bpm,
    duration: Math.ceil(beatOffset / 4),
  };
}

export { parseLyrics };
export type { VocalSection, VocalFeatures };
