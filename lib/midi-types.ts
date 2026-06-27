export interface MidiNote {
  note: number;
  startTime: number;
  duration: number;
  velocity: number;
}

export interface MidiTrack {
  id: string;
  name: string;
  instrument: string;
  program: number;
  notes: MidiNote[];
  color: string;
}

export interface MidiProject {
  tracks: MidiTrack[];
  bpm: number;
  duration: number;
}

export interface GenerateRequest {
  description: string;
  duration: number;
}

export interface GenerateResponse {
  project: MidiProject;
}
