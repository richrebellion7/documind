export type Chunk = { text: string; index: number };

/**
 * Splits text into overlapping chunks on paragraph/sentence boundaries where
 * possible, falling back to a hard split for very long unbroken runs.
 */
export function chunkText(
  text: string,
  { maxChars = 900, overlap = 150 }: { maxChars?: number; overlap?: number } = {}
): Chunk[] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
  const chunks: Chunk[] = [];
  let buffer = "";

  const flush = () => {
    const t = buffer.trim();
    if (t) chunks.push({ text: t, index: chunks.length });
    buffer = "";
  };

  for (const para of paragraphs) {
    const candidate = buffer ? `${buffer}\n\n${para}` : para;
    if (candidate.length <= maxChars) {
      buffer = candidate;
      continue;
    }

    if (buffer) flush();

    if (para.length <= maxChars) {
      buffer = para;
      continue;
    }

    // Paragraph itself exceeds maxChars: split on sentence boundaries.
    const sentences = para.split(/(?<=[.!?])\s+/);
    let sub = "";
    for (const sentence of sentences) {
      const candidateSub = sub ? `${sub} ${sentence}` : sentence;
      if (candidateSub.length <= maxChars) {
        sub = candidateSub;
      } else {
        if (sub) {
          chunks.push({ text: sub.trim(), index: chunks.length });
        }
        if (sentence.length > maxChars) {
          // Hard split an unreasonably long sentence.
          for (let i = 0; i < sentence.length; i += maxChars - overlap) {
            chunks.push({ text: sentence.slice(i, i + maxChars).trim(), index: chunks.length });
          }
          sub = "";
        } else {
          sub = sentence;
        }
      }
    }
    if (sub) buffer = sub;
  }
  flush();

  // Apply light overlap between consecutive chunks for better retrieval context.
  if (overlap > 0 && chunks.length > 1) {
    for (let i = 1; i < chunks.length; i++) {
      const prevTail = chunks[i - 1].text.slice(-overlap);
      chunks[i] = { ...chunks[i], text: `${prevTail}\n${chunks[i].text}` };
    }
  }

  return chunks;
}
