"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";

type PdfjsModule = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<PdfjsModule> | null = null;

/** Lazily loads pdf.js in the browser and wires up its web worker. */
async function getPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function loadPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfjs();
  return pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
}

/** Extracts all text from the document, page by page. */
export async function extractPdfText(doc: PDFDocumentProxy): Promise<string> {
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pages.push(
      content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
    );
  }
  return pages
    .join("\n\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export interface RenderTarget {
  canvas: HTMLCanvasElement;
  scale?: number;
}

type RenderTaskLike = { cancel(): void; promise: Promise<unknown> };

interface CanvasWithRenderTask extends HTMLCanvasElement {
  _renderTask?: RenderTaskLike;
}

/** Renders one page onto a canvas, cancelling any render already running on it. */
export async function renderPdfPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  { canvas, scale = 1.5 }: RenderTarget,
): Promise<void> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const previous = (canvas as CanvasWithRenderTask)._renderTask;
  if (previous) previous.cancel();

  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const renderTask = page.render({ canvasContext: ctx, viewport });
  (canvas as CanvasWithRenderTask)._renderTask = renderTask;
  try {
    await renderTask.promise;
  } catch {
    // RenderingCancelledException - a newer page took over; safe to ignore.
  }
}
