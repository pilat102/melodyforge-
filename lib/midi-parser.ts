import type { MidiNote, MidiTrack, MidiProject } from "./midi-types";

function readVariableLength(
  data: Uint8Array,
  offset: number
): { value: number; bytes: number } {
  let value = 0;
  for (let bytes = 0; bytes < 4; bytes++) {
    const byte = data[offset + bytes];
    value = (value << 7) | (byte & 0x7f);
    if (!(byte & 0x80)) return { value, bytes: bytes + 1 };
  }
  return { value, bytes: 4 };
}

function readUint16(data: Uint8Array, offset: number): number {
  return (data[offset] << 8) | data[offset + 1];
}

function readUint32(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] << 24) |
      (data[offset + 1] << 16) |
      (data[offset + 2] << 8) |
      data[offset + 3]) >>>
    0
  );
}

function readUint24(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2]) >>> 0
  );
}

const TRACK_COLORS = [
  "#6366f1",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#f97316",
  "#14b8a6",
  "#a78bfa",
  "#f472b6",
  "#60a5fa",
  "#34d399",
];

const GM_INSTRUMENTS: string[] = [
  "Acoustic Piano",
  "Bright Piano",
  "Electric Piano",
  "Honky-tonk",
  "Electric Piano 2",
  "Harpsichord",
  "Clavinet",
  "Celesta",
  "Glockenspiel",
  "Music Box",
  "Vibraphone",
  "Marimba",
  "Xylophone",
  "Tubular Bells",
  "Dulcimer",
  "Drawbar Organ",
  "Percussive Organ",
  "Rock Organ",
  "Church Organ",
  "Reed Organ",
  "Accordion",
  "Harmonica",
  "Tango Accordion",
  "Acoustic Guitar (nylon)",
  "Acoustic Guitar (steel)",
  "Electric Guitar (jazz)",
  "Electric Guitar (clean)",
  "Electric Guitar (muted)",
  "Overdriven Guitar",
  "Distortion Guitar",
  "Guitar Harmonics",
  "Acoustic Bass",
  "Electric Bass (finger)",
  "Electric Bass (pick)",
  "Fretless Bass",
  "Slap Bass 1",
  "Slap Bass 2",
  "Synth Bass 1",
  "Synth Bass 2",
  "Violin",
  "Viola",
  "Cello",
  "Contrabass",
  "Tremolo Strings",
  "Pizzicato Strings",
  "Orchestral Harp",
  "Timpani",
  "String Ensemble 1",
  "String Ensemble 2",
  "SynthStrings 1",
  "SynthStrings 2",
  "Choir Aahs",
  "Voice Oohs",
  "Synth Voice",
  "Orchestra Hit",
  "Trumpet",
  "Trombone",
  "Tuba",
  "Muted Trumpet",
  "French Horn",
  "Brass Section",
  "SynthBrass 1",
  "SynthBrass 2",
  "Soprano Sax",
  "Alto Sax",
  "Tenor Sax",
  "Baritone Sax",
  "Oboe",
  "English Horn",
  "Bassoon",
  "Clarinet",
  "Piccolo",
  "Flute",
  "Recorder",
  "Pan Flute",
  "Blown Bottle",
  "Shakuhachi",
  "Whistle",
  "Ocarina",
  "Lead 1 (square)",
  "Lead 2 (sawtooth)",
  "Lead 3 (calliope)",
  "Lead 4 (chiff)",
  "Lead 5 (charang)",
  "Lead 6 (voice)",
  "Lead 7 (fifths)",
  "Lead 8 (bass+lead)",
  "Pad 1 (new age)",
  "Pad 2 (warm)",
  "Pad 3 (polysynth)",
  "Pad 4 (choir)",
  "Pad 5 (bowed)",
  "Pad 6 (metallic)",
  "Pad 7 (halo)",
  "Pad 8 (sweep)",
  "FX 1 (rain)",
  "FX 2 (soundtrack)",
  "FX 3 (crystal)",
  "FX 4 (atmosphere)",
  "FX 5 (brightness)",
  "FX 6 (goblins)",
  "FX 7 (echoes)",
  "FX 8 (sci-fi)",
  "Sitar",
  "Banjo",
  "Shamisen",
  "Koto",
  "Kalimba",
  "Bag pipe",
  "Fiddle",
  "Shanai",
  "Tinkle Bell",
  "Agogo",
  "Steel Drums",
  "Woodblock",
  "Taiko Drum",
  "Melodic Tom",
  "Synth Drum",
  "Reverse Cymbal",
  "Guitar Fret Noise",
  "Breath Noise",
  "Seashore",
  "Bird Tweet",
  "Telephone Ring",
  "Helicopter",
  "Applause",
  "Gunshot",
];

function getInstrumentName(program: number): string {
  return GM_INSTRUMENTS[program] || `Program ${program}`;
}

export function parseMidiFile(arrayBuffer: ArrayBuffer): MidiProject {
  const data = new Uint8Array(arrayBuffer);
  let offset = 0;

  const headerId = String.fromCharCode(data[0], data[1], data[2], data[3]);
  if (headerId !== "MThd") {
    throw new Error("Invalid MIDI file: missing MThd header");
  }
  offset += 8;

  offset += 2; // skip format
  const numTracks = readUint16(data, offset);
  offset += 2;
  const division = readUint16(data, offset);
  offset += 2;

  const ticksPerQuarterNote = division & 0x8000 ? 480 : division;

  let globalBpm = 120;
  const parsedTracks: {
    name: string;
    instrument: string;
    program: number;
    notes: MidiNote[];
  }[] = [];

  for (let trackIndex = 0; trackIndex < numTracks; trackIndex++) {
    if (offset + 8 > data.length) break;

    const trackId = String.fromCharCode(
      data[offset],
      data[offset + 1],
      data[offset + 2],
      data[offset + 3]
    );
    if (trackId !== "MTrk") {
      offset += 4;
      continue;
    }
    offset += 4;
    const trackLength = readUint32(data, offset);
    offset += 4;
    const trackEnd = offset + trackLength;

    if (trackEnd > data.length) break;

    let trackName = `Track ${trackIndex + 1}`;
    let program = 0;
    let lastEventType = 0;
    let absoluteTicks = 0;
    const rawNotes: MidiNote[] = [];
    const noteOnMap = new Map<
      number,
      { startTick: number; velocity: number }
    >();

    while (offset < trackEnd) {
      const delta = readVariableLength(data, offset);
      offset += delta.bytes;
      absoluteTicks += delta.value;

      if (offset >= data.length) break;

      let eventType = data[offset];
      offset++;

      if (eventType === 0xff) {
        const metaType = data[offset];
        offset++;
        const metaLen = readVariableLength(data, offset);
        offset += metaLen.bytes;

        if (metaType === 0x51 && metaLen.value >= 3) {
          const usPerQ = readUint24(data, offset);
          globalBpm = Math.round(60_000_000 / usPerQ);
        } else if (metaType === 0x03) {
          trackName = String.fromCharCode(
            ...data.slice(offset, offset + metaLen.value)
          );
        }

        offset += metaLen.value;
        continue;
      }

      if (eventType >= 0x80 && eventType <= 0xef) {
        lastEventType = eventType;
      } else {
        eventType = lastEventType;
        offset--;
      }

      const statusNibble = eventType & 0xf0;

      if (statusNibble === 0xc0) {
        program = data[offset];
        offset++;
        continue;
      }

      if (statusNibble === 0x90 || statusNibble === 0x80) {
        const note = data[offset];
        offset++;
        const velocity = data[offset];
        offset++;

        if (statusNibble === 0x90 && velocity > 0) {
          if (noteOnMap.has(note)) {
            const prev = noteOnMap.get(note)!;
            rawNotes.push({
              note,
              startTime: prev.startTick / ticksPerQuarterNote,
              duration: (absoluteTicks - prev.startTick) / ticksPerQuarterNote,
              velocity: prev.velocity,
            });
          }
          noteOnMap.set(note, {
            startTick: absoluteTicks,
            velocity,
          });
        } else {
          const entry = noteOnMap.get(note);
          if (entry) {
            noteOnMap.delete(note);
            rawNotes.push({
              note,
              startTime: entry.startTick / ticksPerQuarterNote,
              duration: (absoluteTicks - entry.startTick) / ticksPerQuarterNote,
              velocity: entry.velocity,
            });
          }
        }
        continue;
      }

      if (
        statusNibble === 0xa0 ||
        statusNibble === 0xb0 ||
        statusNibble === 0xe0
      ) {
        offset += 2;
      } else if (statusNibble === 0xd0) {
        offset += 1;
      }
    }

    if (noteOnMap.size > 0) {
      for (const [note, entry] of noteOnMap) {
        rawNotes.push({
          note,
          startTime: entry.startTick / ticksPerQuarterNote,
          duration: 0.25,
          velocity: entry.velocity,
        });
      }
      noteOnMap.clear();
    }

    if (rawNotes.length > 0) {
      parsedTracks.push({
        name: trackName,
        instrument: getInstrumentName(program),
        program,
        notes: rawNotes,
      });
    }
  }

  if (parsedTracks.length === 0) {
    throw new Error("No MIDI tracks found in file");
  }

  const allNotes = parsedTracks.flatMap((t) => t.notes);
  const totalDuration =
    allNotes.length > 0
      ? Math.ceil(Math.max(...allNotes.map((n) => n.startTime + n.duration)))
      : 4;

  const tracks: MidiTrack[] = parsedTracks.map((pt, i) => ({
    id: `track-uploaded-${i}`,
    name: pt.name,
    instrument: pt.instrument,
    program: pt.program,
    notes: pt.notes.map((n) => ({
      note: n.note,
      startTime: n.startTime,
      duration: n.duration,
      velocity: n.velocity,
    })),
    color: TRACK_COLORS[i % TRACK_COLORS.length],
  }));

  return {
    tracks,
    bpm: globalBpm,
    duration: Math.max(totalDuration, 4),
  };
}
