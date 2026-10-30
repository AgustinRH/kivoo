import { NextResponse } from "next/server";
import { deleteTimeBlocksSchema, weeklyPauseSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { addWeeklyPauses, listWeeklyPauses, removeWeeklyPauses } from "@/server/weekly-pauses";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const pauses = await listWeeklyPauses(slug, request);
    return NextResponse.json({ pauses });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = weeklyPauseSchema.parse(await readJson(request));
    const pauses = await addWeeklyPauses(slug, request, input);
    return NextResponse.json({ pauses });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = deleteTimeBlocksSchema.parse(await readJson(request));
    const pauses = await removeWeeklyPauses(slug, request, input.ids);
    return NextResponse.json({ pauses });
  } catch (error) {
    return toErrorResponse(error);
  }
}
