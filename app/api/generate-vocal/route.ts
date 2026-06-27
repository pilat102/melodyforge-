import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateVocalProject } from "@/lib/vocal-generator";

const generateVocalSchema = z.object({
  lyrics: z.string().min(1, "Текст песни обязателен").max(5000),
  voiceType: z.enum(["male", "female"]),
  singingStyle: z.enum(["legato", "staccato", "normal"]),
  bpm: z.number().int().min(40).max(240).default(100),
});

export async function POST(request: NextRequest) {
  const parsed = generateVocalSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Некорректные данные", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { lyrics, voiceType, singingStyle, bpm } = parsed.data;
  const project = generateVocalProject(lyrics, voiceType, singingStyle, bpm);

  return NextResponse.json({ project });
}
