import type { MidiProject } from "./midi-types";

const SAMPLE_RATE = 44100;

function encodeWav(audioBuffer: AudioBuffer): Uint8Array {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const numSamples = audioBuffer.length;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  function writeString(offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, totalSize - 8, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = headerSize;
  for (let sample = 0; sample < numSamples; sample++) {
    for (let channel = 0; channel < numChannels; channel++) {
      const sampleValue = audioBuffer.getChannelData(channel)[sample];
      const clamped = Math.max(-1, Math.min(1, sampleValue));
      const intSample = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

export async function renderToAudioBuffer(
  project: MidiProject,
  selectedTrackIds: Set<string>
): Promise<AudioBuffer> {
  const bpm = project.bpm;
  const beatDuration = 60 / bpm;

  const totalDurationSeconds = project.duration * beatDuration + 1;

  const ctx = new OfflineAudioContext({
    numberOfChannels: 2,
    length: Math.ceil(totalDurationSeconds * SAMPLE_RATE),
    sampleRate: SAMPLE_RATE,
  });

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.3;
  masterGain.connect(ctx.destination);

  for (const track of project.tracks) {
    if (!selectedTrackIds.has(track.id)) continue;

    for (const note of track.notes) {
      const noteStart = note.startTime * beatDuration;
      const noteDuration = note.duration * beatDuration;

      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const panner = ctx.createStereoPanner();

      osc.type = "triangle";
      osc.frequency.value = 440 * Math.pow(2, (note.note - 69) / 12);

      noteGain.gain.setValueAtTime(0, noteStart);
      noteGain.gain.linearRampToValueAtTime(
        (note.velocity / 127) * 0.5,
        noteStart + 0.01
      );
      noteGain.gain.setValueAtTime(
        (note.velocity / 127) * 0.5,
        noteStart + noteDuration - 0.02
      );
      noteGain.gain.linearRampToValueAtTime(0, noteStart + noteDuration);

      panner.pan.value = (Math.random() - 0.5) * 0.3;

      osc.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(masterGain);

      osc.start(noteStart);
      osc.stop(noteStart + noteDuration + 0.05);
    }
  }

  return ctx.startRendering();
}

export function exportWav(
  project: MidiProject,
  selectedTrackIds: Set<string>
): Promise<Uint8Array> {
  return renderToAudioBuffer(project, selectedTrackIds).then(encodeWav);
}

export function downloadWav(
  data: Uint8Array,
  filename: string = "project.wav"
): void {
  const blob = new Blob([data as BlobPart], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
