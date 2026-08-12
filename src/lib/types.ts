export type DocumentStatus = "processing" | "ready" | "error";

export type DocumentMeta = {
  id: string;
  name: string;
  size: number;
  chunkCount: number;
  status: DocumentStatus;
  error?: string;
  createdAt: string;
};

export type Source = {
  index: number;
  docId: string;
  docName: string;
  text: string;
  score: number;
};

export type ChatRole = "user" | "assistant";

export type ChatMessageUI = {
  id: string;
  role: ChatRole;
  content: string;
  sources?: Source[];
  streaming?: boolean;
};
