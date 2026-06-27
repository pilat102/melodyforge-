import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateMidiProject } from "@/lib/midi-generator";

const generateSchema = z.object({
  description: z.string().min(1, "Описание обязательно").max(1000),
  duration: z.number().int().min(1).max(64),
});

export async function POST(request: NextRequest) {
  const parsed = generateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Некорректные данные", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { description, duration } = parsed.data;
  const project = generateMidiProject(description, duration);

  return NextResponse.json({ project });
}
