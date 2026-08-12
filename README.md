# DocuMind

**Chat with your documents. Fully local. No API keys, no cloud, no data leaving your machine.**

DocuMind is a Retrieval-Augmented Generation (RAG) app: upload PDFs, text files, or
markdown notes, and ask questions about them in natural language. Every answer is
grounded in your actual documents and cites the exact passage it came from — the
whole pipeline (embeddings + chat generation) runs on your own hardware through
[Ollama](https://ollama.com), so there's nothing to sign up for and nothing to pay for.

## Why this exists

RAG is one of the most practically useful patterns in applied AI right now — it's how
you get an LLM to answer questions about *your* data instead of whatever it memorized
during training. This project builds the whole pipeline from scratch (chunking,
embeddings, vector search, streaming generation, source attribution) rather than
wrapping a hosted API, to show how the pieces actually fit together.

## Features

- **Drag-and-drop ingestion** — PDF, TXT, and Markdown, parsed and chunked automatically
- **Local vector search** — a file-based vector index ([vectra](https://github.com/Stevenic/vectra)) with cosine similarity, no external database required
- **Local embeddings & generation** — both powered by [Ollama](https://ollama.com); swap models freely (`llama3.2`, `qwen2.5`, etc.)
- **Streaming chat** — token-by-token responses over Server-Sent Events, no client-side polling
- **Source-grounded answers** — every response cites `[1]`, `[2]`, … linked back to the exact chunk it used, with a similarity score
- **Scoped chat** — select a subset of your library to chat with, or query everything at once
- **Zero external services** — no OpenAI key, no Pinecone, no Postgres; everything is a folder on disk

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, Route Handlers) |
| Language | TypeScript |
| UI | Tailwind CSS v4, shadcn/ui (base-ui primitives), lucide-react |
| LLM runtime | Ollama (local) — chat + embeddings |
| Vector store | vectra (local, file-based) |
| PDF parsing | pdf-parse (pdf.js) |
| Markdown rendering | react-markdown + remark-gfm |

## Architecture

```
Upload → extract text → chunk (~900 chars, overlapping) → embed each chunk (Ollama)
       → store in local vector index (vectra), keyed by document

Question → embed query (Ollama) → cosine-similarity search top-K chunks
         → inject as cited context into the system prompt
         → stream the answer back token-by-token (SSE) → render with citations
```

- `src/lib/ollama.ts` — thin wrapper around the Ollama client (embeddings + streaming chat)
- `src/lib/chunk.ts` — paragraph/sentence-aware text chunking with overlap
- `src/lib/extract.ts` — text extraction for PDF/TXT/MD
- `src/lib/store.ts` — document metadata + vector index persistence (`/data`, gitignored)
- `src/app/api/documents` — upload/list/delete documents
- `src/app/api/chat` — retrieval + streaming generation
- `src/components/*`, `src/hooks/*` — the chat/library UI

## Getting started

### Prerequisites

- Node.js 20+
- [Ollama](https://ollama.com) installed and running (`ollama serve`, or the desktop app)
- Two local models pulled:

  ```bash
  ollama pull llama3.2
  ollama pull nomic-embed-text
  ```

  (Any Ollama chat model works for generation — `qwen2.5`, `mistral`, `phi3`, etc. `nomic-embed-text` is the embedding model; it's small and purpose-built for retrieval.)

### Run it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), drop in a PDF or text file, wait
for it to finish processing (a few seconds per page), and start asking questions.

If DocuMind can't reach Ollama, a banner at the top of the app will say so — make sure
`ollama serve` is running on `localhost:11434` (the default).

### Configuration

All optional, via environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Where Ollama is running |
| `EMBED_MODEL` | `nomic-embed-text` | Model used for embeddings |
| `CHAT_MODEL` | `llama3.2` | Default chat model (can also be changed per-session in the UI) |

## Design notes

- **Chunking** splits on paragraph boundaries first, falling back to sentences for
  oversized paragraphs, with a small overlap between adjacent chunks so context isn't
  lost at a boundary.
- **Retrieval** is plain cosine similarity over the whole library by default, or scoped
  to specific documents via a metadata filter — no reranking step, intentionally kept
  simple and inspectable.
- **Ingestion runs asynchronously** after upload responds, so large PDFs don't block the
  request; the UI polls for status until a document flips to "ready".
- **Nothing leaves the machine.** No third-party API calls happen anywhere in the
  pipeline — a deliberate constraint, not just a cost-saving measure.

## License

MIT
