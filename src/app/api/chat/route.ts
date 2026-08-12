import { NextRequest } from "next/server";
import { DEFAULT_CHAT_MODEL, embedText, streamChat, type ChatMessage } from "@/lib/ollama";
import { queryChunks } from "@/lib/store";

export const runtime = "nodejs";

const TOP_K = 6;

type ClientMessage = { role: "user" | "assistant"; content: string };

function buildSystemPrompt(context: string, hasContext: boolean) {
  if (!hasContext) {
    return [
      "You are DocuMind, a helpful assistant.",
      "No documents have been uploaded yet, or none matched this question.",
      "Tell the user to upload a document first, or that you couldn't find relevant context, rather than guessing.",
    ].join(" ");
  }
  return [
    "You are DocuMind, an assistant that answers questions strictly using the provided document excerpts.",
    "Cite every claim with the matching bracketed source number, e.g. [1] or [2][3].",
    "If the excerpts don't contain the answer, say so plainly instead of guessing.",
    "Be concise and use markdown formatting where helpful.",
    "",
    "Document excerpts:",
    context,
  ].join("\n");
}

function sseEvent(type: string, data: unknown) {
  return `data: ${JSON.stringify({ type, ...(data as object) })}\n\n`;
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const messages = (body.messages ?? []) as ClientMessage[];
  const docIds = (body.docIds ?? undefined) as string[] | undefined;
  const model = (body.model as string) || DEFAULT_CHAT_MODEL;

  const lastUser = [...messages].reverse().find((m) => m.role === "user");

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (chunk: string) => controller.enqueue(encoder.encode(chunk));

      try {
        let context = "";
        let sources: { index: number; docId: string; docName: string; text: string; score: number }[] = [];

        if (lastUser?.content) {
          const vector = await embedText(lastUser.content);
          const results = await queryChunks(vector, TOP_K, docIds);
          sources = results.map((r, i) => ({
            index: i + 1,
            docId: r.item.metadata.docId,
            docName: r.item.metadata.docName,
            text: r.item.metadata.text,
            score: r.score,
          }));
          context = sources
            .map((s) => `[${s.index}] (${s.docName})\n${s.text}`)
            .join("\n\n---\n\n");
        }

        send(sseEvent("sources", { sources }));

        const chatMessages: ChatMessage[] = [
          { role: "system", content: buildSystemPrompt(context, sources.length > 0) },
          ...messages.map((m) => ({ role: m.role, content: m.content }) as ChatMessage),
        ];

        for await (const token of streamChat(model, chatMessages)) {
          send(sseEvent("token", { content: token }));
        }

        send(sseEvent("done", {}));
      } catch (err) {
        send(
          sseEvent("error", {
            message:
              err instanceof Error
                ? err.message
                : "Something went wrong while generating a response.",
          })
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
