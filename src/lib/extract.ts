let pdfWorkerConfigured = false;

async function configurePdfWorker(PDFParse: typeof import("pdf-parse").PDFParse) {
  if (pdfWorkerConfigured) return;
  // Under Next.js's bundler, pdfjs-dist's default relative worker lookup
  // resolves to a path that no longer exists post-bundling. Point it at the
  // real file on disk instead so PDF parsing doesn't require a browser-style
  // Worker (we're running server-side in Node anyway).
  const { pathToFileURL } = await import("node:url");
  const path = (await import("node:path")).default;
  const workerPath = path.join(
    process.cwd(),
    "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"
  );
  PDFParse.setWorker(pathToFileURL(workerPath).href);
  pdfWorkerConfigured = true;
}

export async function extractText(buffer: Buffer, filename: string): Promise<string> {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "pdf") {
    const { PDFParse } = await import("pdf-parse");
    await configurePdfWorker(PDFParse);
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }

  if (ext === "txt" || ext === "md" || ext === "markdown") {
    return buffer.toString("utf-8");
  }

  throw new Error(`Unsupported file type: .${ext}. Upload a .pdf, .txt, or .md file.`);
}
