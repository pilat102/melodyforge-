import type { MidiProject } from "./midi-types";

function writeUint16(value: number): Uint8Array {
  return new Uint8Array([(value >> 8) & 0xff, value & 0xff]);
}

function writeUint32(value: number): Uint8Array {
  return new Uint8Array([
    (value >> 24) & 0xff,
    (value >> 16) & 0xff,
    (value >> 8) & 0xff,
    value & 0xff,
  ]);
}

function writeVariableLength(value: number): Uint8Array {
  const bytes: number[] = [];
  bytes.push(value & 0x7f);
  value >>= 7;
  while (value > 0) {
    bytes.unshift((value & 0x7f) | 0x80);
    value >>= 7;
  }
  return new Uint8Array(bytes);
}

function writeString(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

const TICKS_PER_BEAT = 480;

function buildTrackChunk(
  events: { delta: number; data: Uint8Array }[]
): Uint8Array {
  const chunks: Uint8Array[] = [writeString("MTrk")];
  const eventData: Uint8Array[] = [];

  let size = 0;
  for (const ev of events) {
    const deltaBytes = writeVariableLength(ev.delta);
    eventData.push(deltaBytes, ev.data);
    size += deltaBytes.length + ev.data.length;
  }

  chunks.push(writeUint32(size));
  for (const ed of eventData) chunks.push(ed);

  const total = new Uint8Array(chunks.reduce((acc, c) => acc + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    total.set(c, offset);
    offset += c.length;
  }
  return total;
}

export function exportMidi(
  project: MidiProject,
  selectedTrackIds: Set<string>
): Uint8Array {
  const tracksToExport = project.tracks.filter((t) =>
    selectedTrackIds.has(t.id)
  );

  if (tracksToExport.length === 0) {
    throw new Error("No tracks selected for export");
  }

  const header = new Uint8Array(14);
  header.set(writeString("MThd"), 0);
  header.set(writeUint32(6), 4);
  header.set(writeUint16(1), 8);
  header.set(writeUint16(tracksToExport.length + 1), 10);
  header.set(writeUint16(TICKS_PER_BEAT), 12);

  const usPerQuarterNote = Math.round(60_000_000 / project.bpm);

  const tempoEvent: { delta: number; data: Uint8Array } = {
    delta: 0,
    data: new Uint8Array([
      0xff,
      0x51,
      0x03,
      (usPerQuarterNote >> 16) & 0xff,
      (usPerQuarterNote >> 8) & 0xff,
      usPerQuarterNote & 0xff,
    ]),
  };

  const endOfTrack: { delta: number; data: Uint8Array } = {
    delta: 0,
    data: new Uint8Array([0xff, 0x2f, 0x00]),
  };

  const tempoTrackEvents = [tempoEvent, endOfTrack];
  const tempoTrack = buildTrackChunk(tempoTrackEvents);

  const trackChunks: Uint8Array[] = tracksToExport.map((track) => {
    const events: { delta: number; data: Uint8Array }[] = [];

    let lastTick = 0;

    const sortedNotes = [...track.notes].sort(
      (a, b) => a.startTime - b.startTime
    );

    if (track.program > 0) {
      events.push({
        delta: 0,
        data: new Uint8Array([0xc0, track.program & 0x7f]),
      });
    }

    const trackNameBytes = writeString(track.name);
    events.push({
      delta: 0,
      data: new Uint8Array([
        0xff,
        0x03,
        trackNameBytes.length,
        ...trackNameBytes,
      ]),
    });

    for (const note of sortedNotes) {
      const tick = Math.round(note.startTime * TICKS_PER_BEAT);
      const durationTicks = Math.max(
        1,
        Math.round(note.duration * TICKS_PER_BEAT)
      );

      const deltaOn = tick - lastTick;
      if (deltaOn < 0) continue;

      const velocity = Math.max(1, Math.min(127, note.velocity));

      events.push({
        delta: deltaOn,
        data: new Uint8Array([0x90, note.note & 0x7f, velocity]),
      });

      events.push({
        delta: durationTicks,
        data: new Uint8Array([0x80, note.note & 0x7f, 0x00]),
      });

      lastTick = tick + durationTicks;
    }

    events.push({ delta: 0, data: endOfTrack.data });

    return buildTrackChunk(events);
  });

  const allChunks = [header, tempoTrack, ...trackChunks];
  const totalLength = allChunks.reduce((acc, c) => acc + c.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of allChunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

export function downloadMidi(
  data: Uint8Array,
  filename: string = "project.mid"
): void {
  const blob = new Blob([data as BlobPart], { type: "audio/midi" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
