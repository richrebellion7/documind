import path from "node:path";
import fs from "node:fs/promises";
// Imported via a direct relative path into vectra's compiled output, rather
// than the package barrel ("vectra"), because that barrel eagerly pulls in
// optional embedding backends (TransformersEmbeddings, needing
// @huggingface/transformers) that aren't installed and aren't used here —
// embeddings are generated through Ollama instead (see src/lib/ollama.ts).
import { LocalIndex } from "../../node_modules/vectra/lib/LocalIndex";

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

export type ChunkMetadata = {
  docId: string;
  docName: string;
  chunkIndex: number;
  text: string;
};

const DATA_DIR = path.join(process.cwd(), "data");
const DOCS_FILE = path.join(DATA_DIR, "documents.json");
const INDEX_DIR = path.join(DATA_DIR, "vector-index");

let indexInstance: LocalIndex<ChunkMetadata> | null = null;

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function getIndex(): Promise<LocalIndex<ChunkMetadata>> {
  if (indexInstance) return indexInstance;
  await ensureDataDir();
  const index = new LocalIndex<ChunkMetadata>(INDEX_DIR);
  if (!(await index.isIndexCreated())) {
    await index.createIndex();
  }
  indexInstance = index;
  return index;
}

export async function loadDocuments(): Promise<DocumentMeta[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(DOCS_FILE, "utf-8");
    return JSON.parse(raw) as DocumentMeta[];
  } catch {
    return [];
  }
}

async function saveDocuments(docs: DocumentMeta[]) {
  await ensureDataDir();
  await fs.writeFile(DOCS_FILE, JSON.stringify(docs, null, 2), "utf-8");
}

export async function addDocument(meta: DocumentMeta) {
  const docs = await loadDocuments();
  docs.unshift(meta);
  await saveDocuments(docs);
}

export async function updateDocument(id: string, patch: Partial<DocumentMeta>) {
  const docs = await loadDocuments();
  const next = docs.map((d) => (d.id === id ? { ...d, ...patch } : d));
  await saveDocuments(next);
}

export async function removeDocument(id: string) {
  const docs = await loadDocuments();
  await saveDocuments(docs.filter((d) => d.id !== id));

  const index = await getIndex();
  const items = await index.listItemsByMetadata({ docId: { $eq: id } });
  await index.deleteItems(items.map((i) => i.id));
}

export async function insertChunk(
  id: string,
  vector: number[],
  metadata: ChunkMetadata
) {
  const index = await getIndex();
  await index.insertItem({ id, vector, metadata });
}

export async function queryChunks(
  vector: number[],
  topK: number,
  docIds?: string[]
) {
  const index = await getIndex();
  const filter = docIds && docIds.length > 0 ? { docId: { $in: docIds } } : undefined;
  return index.queryItems(vector, "", topK, filter);
}
