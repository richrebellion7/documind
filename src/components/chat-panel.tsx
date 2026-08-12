"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Square, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageBubble } from "@/components/message-bubble";
import type { ChatMessageUI } from "@/lib/types";

export function ChatPanel({
  messages,
  isStreaming,
  models,
  model,
  onModelChange,
  hasReadyDocs,
  scopeLabel,
  onSend,
  onStop,
}: {
  messages: ChatMessageUI[];
  isStreaming: boolean;
  models: string[];
  model: string;
  onModelChange: (m: string) => void;
  hasReadyDocs: boolean;
  scopeLabel: string;
  onSend: (content: string) => void;
  onStop: () => void;
}) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submit = () => {
    if (!input.trim() || isStreaming) return;
    onSend(input);
    setInput("");
  };

  return (
    <div className="flex h-full flex-1 flex-col">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div>
          <h2 className="text-sm font-semibold">Chat</h2>
          <p className="text-xs text-muted-foreground">{scopeLabel}</p>
        </div>
        <Select value={model} onValueChange={(v) => v && onModelChange(v)}>
          <SelectTrigger className="w-44" size="sm">
            <SelectValue placeholder="Select model" />
          </SelectTrigger>
          <SelectContent>
            {models.length === 0 && (
              <SelectItem value="none" disabled>
                No models found
              </SelectItem>
            )}
            {models.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      <ScrollArea className="flex-1 px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 py-6">
          {messages.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-24 text-center text-muted-foreground">
              <MessageSquareText className="size-8" />
              <p className="text-sm font-medium text-foreground">
                {hasReadyDocs ? "Ask something about your documents" : "Upload a document to start"}
              </p>
              <p className="max-w-xs text-xs">
                {hasReadyDocs
                  ? "Answers are grounded in your uploaded files and cite their sources."
                  : "Drop a PDF, TXT, or MD file in the sidebar, then come back here to chat with it."}
              </p>
            </div>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="border-t p-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Ask a question about your documents…"
            className="min-h-11 resize-none"
            rows={1}
          />
          {isStreaming ? (
            <Button variant="secondary" onClick={onStop}>
              <Square className="size-4" />
            </Button>
          ) : (
            <Button onClick={submit} disabled={!input.trim()}>
              <Send className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
