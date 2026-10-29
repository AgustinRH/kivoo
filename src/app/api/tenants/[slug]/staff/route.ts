import { NextResponse } from "next/server";
import { staffSchema, teamSizeSchema } from "@/lib/validators";
import { readJson, toErrorResponse } from "@/server/http";
import { createStaff, listStaff, setTeamSize } from "@/server/staff";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    return NextResponse.json(await listStaff(slug, request));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = teamSizeSchema.parse(await readJson(request));
    return NextResponse.json(await setTeamSize(slug, request, input.teamSize));
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { slug } = await context.params;
    const input = staffSchema.parse(await readJson(request));
    const person = await createStaff(slug, request, input);
    return NextResponse.json(person, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
