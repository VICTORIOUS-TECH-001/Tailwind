"use client";

import { useEffect, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { renderPdfPage } from "@/lib/pdf";

interface PdfPaneProps {
  doc: PDFDocumentProxy | null;
  name: string | null;
  page: number;
  loading: boolean;
  onPageChange: (page: number) => void;
  onOpenFile: (file: File) => void;
}

export default function PdfPane({
  doc,
  name,
  page,
  loading,
  onPageChange,
  onOpenFile,
}: PdfPaneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    renderPdfPage(doc, page, { canvas }).catch(() => undefined);
  }, [doc, page]);

  const openPicker = () => inputRef.current?.click();

  return (
    <section className="glass-panel glass-hover flex min-h-[650px] flex-col overflow-hidden">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/40 p-5">
        <button
          type="button"
          onClick={openPicker}
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] px-5 py-2.5 font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5"
        >
          {doc ? "Open another PDF" : "Open PDF"}
        </button>

        {doc && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onPageChange(Math.max(1, page - 1))}
              disabled={page <= 1}
              className="rounded-full bg-[#818cf8]/20 px-4 py-2 font-medium text-white backdrop-blur-sm transition-all hover:bg-[#6366f1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <span className="rounded-full bg-[#818cf8]/30 px-4 py-1.5 text-sm font-medium">
              Page {page} / {doc.numPages}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(Math.min(doc.numPages, page + 1))}
              disabled={page >= doc.numPages}
              className="rounded-full bg-[#818cf8]/20 px-4 py-2 font-medium text-white backdrop-blur-sm transition-all hover:bg-[#6366f1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}

        <span className="text-xs text-slate-400">
          {name ? name : "No PDF loaded"}
        </span>
      </div>

      <div className="flex flex-1 justify-center overflow-y-auto bg-black/20 p-6">
        {doc ? (
          <canvas
            ref={canvasRef}
            className="max-w-full rounded-lg shadow-2xl"
          />
        ) : (
          <div className="py-20 text-center text-slate-400">
            <p className="mb-4 text-5xl opacity-40">📄</p>
            <p>{loading ? "Opening PDF..." : "Upload a PDF to begin reading"}</p>
            <button type="button" onClick={openPicker} className="btn-primary mt-5">
              Select PDF
            </button>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onOpenFile(file);
          event.target.value = "";
        }}
      />
    </section>
  );
}
