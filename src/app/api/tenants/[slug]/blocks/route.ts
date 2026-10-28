import { NextResponse } from "next/server";
import { deleteTimeBlocksSchema, timeBlockSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { addTimeBlock, listTimeBlocks, removeTimeBlocks } from "@/server/time-blocks";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const blocks = await listTimeBlocks(slug, request);
    return NextResponse.json({ blocks });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = timeBlockSchema.parse(await readJson(request));
    const blocks = await addTimeBlock(slug, request, input);
    return NextResponse.json({ blocks });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = deleteTimeBlocksSchema.parse(await readJson(request));
    const blocks = await removeTimeBlocks(slug, request, input);
    return NextResponse.json({ blocks });
  } catch (error) {
    return toErrorResponse(error);
  }
}
