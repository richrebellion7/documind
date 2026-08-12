"use client";

import { useCallback, useRef, useState } from "react";
import type { ChatMessageUI, Source } from "@/lib/types";

let idCounter = 0;
const nextId = () => `msg-${Date.now()}-${idCounter++}`;

export function useChat() {
  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (content: string, docIds: string[], model: string) => {
      const trimmed = content.trim();
      if (!trimmed || isStreaming) return;

      const userMsg: ChatMessageUI = { id: nextId(), role: "user", content: trimmed };
      const assistantId = nextId();
      const history = [...messages, userMsg];

      setMessages([...history, { id: assistantId, role: "assistant", content: "", streaming: true }]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const patchAssistant = (patch: Partial<ChatMessageUI>) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m))
        );
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history.map(({ role, content }) => ({ role, content })),
            docIds,
            model,
          }),
          signal: controller.signal,
        });

        if (!res.body) throw new Error("No response stream from server.");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let text = "";
        let sources: Source[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const raw of events) {
            const line = raw.trim();
            if (!line.startsWith("data:")) continue;
            const payload = JSON.parse(line.slice(5).trim());

            if (payload.type === "sources") {
              sources = payload.sources;
              patchAssistant({ sources });
            } else if (payload.type === "token") {
              text += payload.content;
              patchAssistant({ content: text });
            } else if (payload.type === "error") {
              text += `\n\n**Error:** ${payload.message}`;
              patchAssistant({ content: text });
            }
          }
        }

        patchAssistant({ streaming: false });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          patchAssistant({
            content: `**Error:** ${err instanceof Error ? err.message : "Failed to reach the server."}`,
            streaming: false,
          });
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [messages, isStreaming]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clear = useCallback(() => setMessages([]), []);

  return { messages, send, stop, clear, isStreaming };
}
