import { NextResponse } from "next/server";
import { isOllamaReachable, listModels } from "@/lib/ollama";

export const runtime = "nodejs";

export async function GET() {
  const reachable = await isOllamaReachable();
  if (!reachable) {
    return NextResponse.json(
      { reachable: false, models: [] },
      { status: 200 }
    );
  }
  const models = await listModels();
  return NextResponse.json({ reachable: true, models });
}
