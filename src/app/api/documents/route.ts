import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { extractText } from "@/lib/extract";
import { chunkText } from "@/lib/chunk";
import { embedText } from "@/lib/ollama";
import { addDocument, insertChunk, loadDocuments, updateDocument } from "@/lib/store";

export const runtime = "nodejs";

export async function GET() {
  const docs = await loadDocuments();
  return NextResponse.json({ documents: docs });
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  const allowed = /\.(pdf|txt|md|markdown)$/i;
  if (!allowed.test(file.name)) {
    return NextResponse.json(
      { error: "Unsupported file type. Upload a .pdf, .txt, or .md file." },
      { status: 400 }
    );
  }

  const id = randomUUID();
  const buffer = Buffer.from(await file.arrayBuffer());

  await addDocument({
    id,
    name: file.name,
    size: file.size,
    chunkCount: 0,
    status: "processing",
    createdAt: new Date().toISOString(),
  });

  // Ingest in the background so the upload responds immediately; the client
  // polls GET /api/documents to observe status transition to "ready".
  (async () => {
    try {
      const text = await extractText(buffer, file.name);
      const chunks = chunkText(text);

      if (chunks.length === 0) {
        await updateDocument(id, { status: "error", error: "No extractable text found in file." });
        return;
      }

      for (const chunk of chunks) {
        const vector = await embedText(chunk.text);
        await insertChunk(`${id}:${chunk.index}`, vector, {
          docId: id,
          docName: file.name,
          chunkIndex: chunk.index,
          text: chunk.text,
        });
      }

      await updateDocument(id, { status: "ready", chunkCount: chunks.length });
    } catch (err) {
      await updateDocument(id, {
        status: "error",
        error: err instanceof Error ? err.message : "Failed to process document.",
      });
    }
  })();

  return NextResponse.json({ id }, { status: 202 });
}
