"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Trash2, UploadCloud, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DocumentMeta } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusIcon({ status }: { status: DocumentMeta["status"] }) {
  if (status === "processing") return <Loader2 className="size-3.5 animate-spin text-muted-foreground" />;
  if (status === "error") return <AlertCircle className="size-3.5 text-destructive" />;
  return <CheckCircle2 className="size-3.5 text-emerald-500" />;
}

export function Sidebar({
  documents,
  selectedIds,
  onToggleSelect,
  onUpload,
  onRemove,
}: {
  documents: DocumentMeta[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onUpload: (file: File) => void;
  onRemove: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => onUpload(f));
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-r bg-sidebar">
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
          D
        </div>
        <div>
          <h1 className="text-sm font-semibold leading-none">DocuMind</h1>
          <p className="text-xs text-muted-foreground">Local RAG, no cloud</p>
        </div>
      </div>

      <Separator />

      <div className="p-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors",
            dragActive ? "border-primary bg-accent" : "border-border hover:bg-accent/50"
          )}
        >
          <UploadCloud className="size-5 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Click to upload</span> or drag & drop
          </p>
          <p className="text-[10px] text-muted-foreground">PDF, TXT, or MD</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.txt,.md,.markdown"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <div className="flex items-center justify-between px-4 pb-2">
        <span className="text-xs font-medium text-muted-foreground">
          Library {documents.length > 0 && `(${documents.length})`}
        </span>
        {documents.length > 0 && (
          <span className="text-[10px] text-muted-foreground">
            {selectedIds.size === 0 ? "using all docs" : `${selectedIds.size} selected`}
          </span>
        )}
      </div>

      <ScrollArea className="flex-1 px-3">
        <div className="flex flex-col gap-1.5 pb-4">
          {documents.length === 0 && (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">
              No documents yet. Upload one to get started.
            </p>
          )}
          {documents.map((doc) => (
            <div
              key={doc.id}
              className={cn(
                "group flex items-start gap-2 rounded-md border bg-card px-2.5 py-2 text-xs transition-colors",
                doc.status === "ready" && selectedIds.has(doc.id) && "border-primary/60 bg-accent"
              )}
            >
              {doc.status === "ready" ? (
                <Checkbox
                  checked={selectedIds.has(doc.id)}
                  onCheckedChange={() => onToggleSelect(doc.id)}
                  className="mt-0.5"
                />
              ) : (
                <FileText className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={doc.name}>
                  {doc.name}
                </p>
                <div className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                  <StatusIcon status={doc.status} />
                  {doc.status === "ready" && (
                    <span>
                      {doc.chunkCount} chunks · {formatBytes(doc.size)}
                    </span>
                  )}
                  {doc.status === "processing" && <span>Processing…</span>}
                  {doc.status === "error" && (
                    <Tooltip>
                      <TooltipTrigger className="rounded-full">
                        <Badge variant="destructive" className="h-4 px-1 text-[10px]">
                          failed
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>{doc.error ?? "Unknown error"}</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-6 shrink-0 opacity-0 group-hover:opacity-100"
                onClick={() => onRemove(doc.id)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </ScrollArea>

      <Separator />
      <div className="px-4 py-3 text-[10px] leading-relaxed text-muted-foreground">
        Runs 100% on your machine via Ollama. Nothing leaves this device.
      </div>
    </aside>
  );
}
