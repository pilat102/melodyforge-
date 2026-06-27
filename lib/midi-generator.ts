import type { MidiNote, MidiTrack, MidiProject } from "./midi-types";

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

type Scale = number[];

const SCALES: Record<string, Scale> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
};

const CHORD_TYPES: Record<string, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
};

interface DescFeatures {
  bpm: number;
  root: number;
  scale: Scale;
  scaleName: string;
  programs: number[];
  drumIntensity: number;
  noteDensity: number;
  complexity: number;
}

const GENRE_HINTS: Record<string, Partial<DescFeatures>> = {
  rock: {
    bpm: 120,
    programs: [30, 34, 29, 25],
    drumIntensity: 0.9,
    noteDensity: 0.3,
    complexity: 0.5,
  },
  jazz: {
    bpm: 100,
    programs: [1, 34, 67, 71],
    drumIntensity: 0.4,
    noteDensity: 0.6,
    complexity: 0.9,
  },
  electronic: {
    bpm: 130,
    programs: [81, 88, 90, 88],
    drumIntensity: 0.8,
    noteDensity: 0.5,
    complexity: 0.6,
  },
  classical: {
    bpm: 80,
    programs: [1, 49, 41, 49],
    drumIntensity: 0.1,
    noteDensity: 0.7,
    complexity: 0.8,
  },
  pop: {
    bpm: 120,
    programs: [1, 34, 30, 6],
    drumIntensity: 0.7,
    noteDensity: 0.5,
    complexity: 0.4,
  },
  "lo-fi": {
    bpm: 80,
    programs: [4, 34, 52, 89],
    drumIntensity: 0.3,
    noteDensity: 0.3,
    complexity: 0.3,
  },
  "hip hop": {
    bpm: 90,
    programs: [1, 34, 39, 89],
    drumIntensity: 0.7,
    noteDensity: 0.4,
    complexity: 0.5,
  },
  metal: {
    bpm: 140,
    programs: [30, 32, 50, 52],
    drumIntensity: 1.0,
    noteDensity: 0.7,
    complexity: 0.7,
  },
};

const MOOD_ADJUSTMENTS: Record<string, Partial<DescFeatures>> = {
  happy: { root: 0, scaleName: "major", noteDensity: 0.6 },
  sad: { root: 0, scaleName: "minor", bpm: 60, noteDensity: 0.3 },
  energetic: { bpm: 140, drumIntensity: 0.9, noteDensity: 0.7 },
  relaxed: { bpm: 70, drumIntensity: 0.2, noteDensity: 0.3 },
  dark: { root: 0, scaleName: "minor", bpm: 70, drumIntensity: 0.5 },
  aggressive: { bpm: 150, drumIntensity: 1.0, noteDensity: 0.8 },
  calm: { bpm: 65, drumIntensity: 0.1, noteDensity: 0.2 },
  uplifting: { root: 0, scaleName: "major", bpm: 130, noteDensity: 0.6 },
};

const INST_MAP: Record<string, number> = {
  piano: 1,
  guitar: 25,
  bass: 34,
  strings: 49,
  synth: 81,
  drums: 128,
  pad: 89,
  organ: 17,
  brass: 57,
  flute: 74,
  violin: 41,
  cello: 43,
  trumpet: 57,
  sax: 67,
  choir: 53,
};

const TRACK_COLORS = [
  "#6366f1",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#f97316",
  "#14b8a6",
];

function detectFeatures(description: string): DescFeatures {
  const lower = description.toLowerCase();

  let bpm = 120;
  let root = 60;
  let scaleName = "major";
  let programs: number[] = [1, 34, 81];
  let drumIntensity = 0.5;
  let noteDensity = 0.5;
  let complexity = 0.5;

  for (const [genre, hints] of Object.entries(GENRE_HINTS)) {
    if (lower.includes(genre)) {
      if (hints.bpm) bpm = hints.bpm;
      if (hints.programs) programs = hints.programs;
      if (hints.drumIntensity !== undefined)
        drumIntensity = hints.drumIntensity;
      if (hints.noteDensity !== undefined) noteDensity = hints.noteDensity;
      if (hints.complexity !== undefined) complexity = hints.complexity;
    }
  }

  for (const [mood, adj] of Object.entries(MOOD_ADJUSTMENTS)) {
    if (lower.includes(mood)) {
      if (adj.bpm) bpm = adj.bpm;
      if (adj.root !== undefined) root = adj.root;
      if (adj.scaleName) scaleName = adj.scaleName;
      if (adj.noteDensity !== undefined) noteDensity = adj.noteDensity;
      if (adj.drumIntensity !== undefined) drumIntensity = adj.drumIntensity;
    }
  }

  const bpmMatch = lower.match(/(\d+)\s*bpm/);
  if (bpmMatch) {
    bpm = clamp(parseInt(bpmMatch[1]), 40, 240);
  }

  for (const [inst, prog] of Object.entries(INST_MAP)) {
    if (lower.includes(inst)) {
      programs.unshift(prog);
    }
  }

  programs = [...new Set(programs)].slice(0, 4);

  const scale = SCALES[scaleName] || SCALES.major;
  const rootNote = 60 + (root % 12);

  return {
    bpm,
    root: rootNote,
    scale,
    scaleName,
    programs,
    drumIntensity,
    noteDensity,
    complexity,
  };
}

function generateDrumTrack(duration: number, density: number): MidiTrack {
  const notes: MidiNote[] = [];
  const beatCount = duration * 4;

  for (let beat = 0; beat < beatCount; beat++) {
    if (beat % 4 === 0) {
      notes.push({
        note: 36,
        startTime: beat / 4,
        duration: 0.25,
        velocity: randomInt(90, 110),
      });
    }
    if (beat % 4 === 2 && Math.random() < density) {
      notes.push({
        note: 38,
        startTime: beat / 4,
        duration: 0.25,
        velocity: randomInt(80, 100),
      });
    }
    if (beat % 2 === 0 && Math.random() < density * 0.4) {
      notes.push({
        note: 42,
        startTime: beat / 4 + 0.5,
        duration: 0.125,
        velocity: randomInt(70, 90),
      });
    }
  }

  return {
    id: "track-drums",
    name: "Drums",
    instrument: "Drums",
    program: 128,
    notes,
    color: TRACK_COLORS[1],
  };
}

function chordNotes(root: number, scale: Scale, type: string): number[] {
  const intervals = CHORD_TYPES[type] || CHORD_TYPES.major;
  return intervals.map((i) => {
    const octave = Math.floor(i / 12);
    const semitone = scale[i % scale.length] + octave * 12;
    return root + semitone;
  });
}

function generateChordTrack(
  duration: number,
  features: DescFeatures
): MidiTrack {
  const notes: MidiNote[] = [];
  const chordDuration = Math.max(1, Math.floor(4 / features.complexity));
  const chords = [
    "major",
    "minor",
    "minor",
    "major",
    "major",
    "minor",
    "dim",
    "major",
  ];

  for (let beat = 0; beat < duration; beat += chordDuration) {
    if (Math.random() < 0.7) {
      const chordType =
        chords[Math.floor(beat / chordDuration) % chords.length];
      const rootOffset = Math.floor(beat / chordDuration) % 4;
      const root = features.root + rootOffset * 2;
      const cn = chordNotes(root, features.scale, chordType);
      for (const n of cn) {
        notes.push({
          note: n + 12,
          startTime: beat + Math.random() * 0.1,
          duration: chordDuration * 0.8,
          velocity: randomInt(50, 75),
        });
      }
    }
  }

  return {
    id: "track-chords",
    name: "Chords",
    instrument: "Piano",
    program: features.programs[0] || 1,
    notes,
    color: TRACK_COLORS[0],
  };
}

function generateBassTrack(
  duration: number,
  features: DescFeatures
): MidiTrack {
  const notes: MidiNote[] = [];
  const pattern: number[] = [0, -2, 3, -2, 0, 3, -2, 0];

  for (let beat = 0; beat < duration; beat += 1) {
    if (Math.random() < features.noteDensity * 0.8 + 0.2) {
      const scaleIdx = pattern[Math.floor(beat) % pattern.length];
      const noteIdx =
        ((scaleIdx % features.scale.length) + features.scale.length) %
        features.scale.length;
      const octaveOffset = Math.floor(beat / 8) * 12;
      const note = features.root - 12 + features.scale[noteIdx] + octaveOffset;
      notes.push({
        note: clamp(note + 12, 28, 60),
        startTime: beat,
        duration: 0.75,
        velocity: randomInt(80, 105),
      });
    }
  }

  return {
    id: "track-bass",
    name: "Bass",
    instrument: "Bass",
    program: features.programs[1] || 34,
    notes,
    color: TRACK_COLORS[2],
  };
}

function scaleNote(root: number, scale: Scale, index: number): number {
  const octave = Math.floor((index + scale.length) / scale.length) - 1;
  const idx = ((index % scale.length) + scale.length) % scale.length;
  return root + scale[idx] + octave * 12;
}

function generateMelodyTrack(
  duration: number,
  features: DescFeatures
): MidiTrack {
  const notes: MidiNote[] = [];
  const subdiv = features.complexity > 0.6 ? 0.25 : 0.5;
  const maxBeats = duration * 4;

  for (let beat = 0; beat < maxBeats; beat += subdiv * 4) {
    if (Math.random() < features.noteDensity * 0.6 + 0.1) {
      const phrasePos = Math.floor(beat / 16);
      const direction = phrasePos % 2 === 0 ? 1 : -1;
      const baseIdx = Math.floor(beat / 4) * direction;
      const leap = Math.random() < 0.3 ? randomInt(2, 4) * direction : 0;
      const noteIdx = baseIdx + leap + randomInt(-1, 1);
      const note = scaleNote(features.root + 24, features.scale, noteIdx);
      const dur = Math.random() < 0.4 ? 0.5 : 1;
      notes.push({
        note: clamp(note, 48, 96),
        startTime: beat / 4,
        duration: dur,
        velocity: randomInt(65, 90),
      });
    }
  }

  return {
    id: "track-melody",
    name: "Melody",
    instrument: "Lead",
    program: features.programs[2] || 81,
    notes,
    color: TRACK_COLORS[3],
  };
}

function generatePadTrack(
  duration: number,
  features: DescFeatures
): MidiTrack | null {
  if (features.complexity < 0.4 || features.programs.length < 4) return null;

  const notes: MidiNote[] = [];
  for (let beat = 0; beat < duration; beat += 4) {
    const rootOffset = Math.floor(beat / 4) % 4;
    const root = features.root + rootOffset * 2 + 24;
    const cn = chordNotes(root, features.scale, "major");
    for (const n of cn) {
      notes.push({
        note: clamp(n, 60, 96),
        startTime: beat,
        duration: 3.5,
        velocity: randomInt(40, 60),
      });
    }
  }

  return {
    id: "track-pad",
    name: "Pad",
    instrument: "Synth Pad",
    program: features.programs[3] || 89,
    notes,
    color: TRACK_COLORS[4],
  };
}

export function generateMidiProject(
  description: string,
  duration: number
): MidiProject {
  const features = detectFeatures(description);
  const beats = Math.max(4, Math.ceil(duration * (features.bpm / 120)));

  const tracks: MidiTrack[] = [];

  const drumTrack = generateDrumTrack(beats, features.drumIntensity);
  tracks.push(drumTrack);

  const chordTrack = generateChordTrack(beats, features);
  tracks.push(chordTrack);

  const bassTrack = generateBassTrack(beats, features);
  tracks.push(bassTrack);

  const melodyTrack = generateMelodyTrack(beats, features);
  tracks.push(melodyTrack);

  const padTrack = generatePadTrack(beats, features);
  if (padTrack) tracks.push(padTrack);

  return { tracks, bpm: features.bpm, duration: beats };
}
