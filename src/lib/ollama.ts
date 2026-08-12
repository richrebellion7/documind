import { Ollama } from "ollama";

export const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
export const EMBED_MODEL = process.env.EMBED_MODEL || "nomic-embed-text";
export const DEFAULT_CHAT_MODEL = process.env.CHAT_MODEL || "llama3.2";

export const ollama = new Ollama({ host: OLLAMA_HOST });

export async function embedText(text: string): Promise<number[]> {
  const res = await ollama.embeddings({ model: EMBED_MODEL, prompt: text });
  return res.embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (const t of texts) {
    out.push(await embedText(t));
  }
  return out;
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function* streamChat(model: string, messages: ChatMessage[]) {
  const response = await ollama.chat({ model, messages, stream: true });
  for await (const part of response) {
    if (part.message?.content) {
      yield part.message.content;
    }
  }
}

export async function listModels() {
  try {
    const res = await ollama.list();
    return res.models.map((m) => m.name);
  } catch {
    return [];
  }
}

export async function isOllamaReachable(): Promise<boolean> {
  try {
    await ollama.list();
    return true;
  } catch {
    return false;
  }
}
