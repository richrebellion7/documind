import { NextRequest, NextResponse } from "next/server";
import { removeDocument } from "@/lib/store";

export const runtime = "nodejs";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await removeDocument(id);
  return NextResponse.json({ ok: true });
}
