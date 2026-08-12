"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { Sidebar } from "@/components/sidebar";
import { ChatPanel } from "@/components/chat-panel";
import { useDocuments } from "@/hooks/use-documents";
import { useChat } from "@/hooks/use-chat";

export function AppShell() {
  const { documents, upload, remove } = useDocuments();
  const { messages, send, stop, isStreaming } = useChat();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState<string>("");
  const [ollamaReachable, setOllamaReachable] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/models")
      .then((r) => r.json())
      .then((data) => {
        setOllamaReachable(data.reachable);
        setModels(data.models ?? []);
        if (data.models?.length) {
          const preferred = data.models.find((m: string) => m.includes("llama3.2")) ?? data.models[0];
          setModel(preferred);
        }
        if (!data.reachable) {
          toast.error("Can't reach Ollama at localhost:11434. Is it running?");
        }
      })
      .catch(() => setOllamaReachable(false));
  }, []);

  const readyDocs = useMemo(() => documents.filter((d) => d.status === "ready"), [documents]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const scopeLabel =
    readyDocs.length === 0
      ? "No documents in your library yet"
      : selectedIds.size === 0
      ? `Searching all ${readyDocs.length} document${readyDocs.length > 1 ? "s" : ""}`
      : `Searching ${selectedIds.size} selected document${selectedIds.size > 1 ? "s" : ""}`;

  return (
    <div className="flex h-svh flex-col">
      {ollamaReachable === false && (
        <div className="flex items-center gap-2 border-b bg-destructive/10 px-4 py-2 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" />
          Can&apos;t reach Ollama at <code className="font-mono">localhost:11434</code>. Run{" "}
          <code className="font-mono">ollama serve</code> and refresh.
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <Sidebar
          documents={documents}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onUpload={upload}
          onRemove={(id) => {
            remove(id);
            setSelectedIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
          }}
        />
        <ChatPanel
          messages={messages}
          isStreaming={isStreaming}
          models={models}
          model={model}
          onModelChange={setModel}
          hasReadyDocs={readyDocs.length > 0}
          scopeLabel={scopeLabel}
          onSend={(content) => send(content, Array.from(selectedIds), model)}
          onStop={stop}
        />
      </div>
    </div>
  );
}
