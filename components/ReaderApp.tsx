"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import AiPanel from "./AiPanel";
import AuthPanel from "./AuthPanel";
import NotesPanel from "./NotesPanel";
import PdfPane from "./PdfPane";
import ReadAloudOverlay from "./ReadAloudOverlay";
import ReaderPanel from "./ReaderPanel";
import SpeedReadingOverlay from "./SpeedReadingOverlay";
import VaultPanel from "./VaultPanel";
import { extractPdfText, loadPdf } from "@/lib/pdf";
import {
  fetchCloudNotes,
  fetchCloudVault,
  fetchMe,
  postAuth,
  postLogout,
  pushCloudNotes,
  pushCloudVault,
} from "@/lib/api-client";
import { mergeNotes, mergeVaultItems, notesToRows } from "@/lib/sync";
import {
  loadListenVault,
  loadNotes,
  saveListenVault,
  saveNotes,
} from "@/lib/storage";
import type { ListenItem, NoteVault, SessionUser, SyncStatus } from "@/lib/types";

const SYNC_DEBOUNCE_MS = 900;

export default function ReaderApp() {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [text, setText] = useState("");
  const [docId, setDocId] = useState("scratch");
  const [notes, setNotes] = useState<NoteVault>({});
  const [vault, setVault] = useState<ListenItem[]>([]);
  const [readerOpen, setReaderOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);

  // Cloud sync state (Neon Postgres behind /api/auth and /api/notes|vault).
  const [user, setUser] = useState<SessionUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // True while local/cloud data is being applied - suppresses sync pushes.
  const hydrating = useRef(true);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ notes: {} as NoteVault, vault: [] as ListenItem[] });

  useEffect(() => {
    latest.current = { notes, vault };
  }, [notes, vault]);

  const pushBoth = useCallback(async () => {
    if (!user) return;
    setSyncStatus("saving");
    const [okNotes, okVault] = await Promise.all([
      pushCloudNotes(latest.current.notes),
      pushCloudVault(latest.current.vault),
    ]);
    if (okNotes && okVault) {
      setSyncStatus("synced");
      return;
    }
    // A 401 means the session expired - drop back to local mode.
    const me = await fetchMe();
    if (!me) {
      setUser(null);
      setSyncStatus("local");
    } else {
      setSyncStatus("error");
    }
  }, [user]);

  /** Pull cloud data, merge it with the given local state, push the union back. */
  const pullAndMerge = useCallback(
    async (account: SessionUser, localNotes: NoteVault, localVault: ListenItem[]) => {
      hydrating.current = true;
      setSyncStatus("saving");
      const [cloudNotes, cloudVault] = await Promise.all([
        fetchCloudNotes(),
        fetchCloudVault(),
      ]);
      if (cloudNotes === null || cloudVault === null) {
        setSyncStatus("error");
        hydrating.current = false;
        return;
      }
      const mergedNotes = mergeNotes(localNotes, cloudNotes);
      const mergedVault = mergeVaultItems(localVault, cloudVault);
      latest.current = { notes: mergedNotes, vault: mergedVault };
      setNotes(mergedNotes);
      saveNotes(mergedNotes);
      setVault(mergedVault);
      saveListenVault(mergedVault);
      const [okNotes, okVault] = await Promise.all([
        pushCloudNotes(mergedNotes),
        pushCloudVault(mergedVault),
      ]);
      setSyncStatus(okNotes && okVault ? "synced" : "error");
      hydrating.current = false;
    },
    [],
  );

  useEffect(() => {
    hydrating.current = true;
    const localNotes = loadNotes();
    const localVault = loadListenVault();
    setNotes(localNotes);
    setVault(localVault);
    void (async () => {
      const me = await fetchMe();
      if (me) {
        setUser(me);
        await pullAndMerge(me, localNotes, localVault);
      } else {
        hydrating.current = false;
      }
    })();
  }, [pullAndMerge]);

  // Debounced cloud push whenever notes or vault change while signed in.
  useEffect(() => {
    if (!user || hydrating.current) return;
    setSyncStatus("saving");
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      void pushBoth();
    }, SYNC_DEBOUNCE_MS);
    return () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
    };
  }, [notes, vault, user, pushBoth]);

  const openFile = useCallback(async (file: File) => {
    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const doc = await loadPdf(buffer);
      const fullText = await extractPdfText(doc);
      const name = file.name.replace(/\.pdf$/i, "");
      const id = `pdf::${name}`;
      setPdfDoc(doc);
      setPdfName(name);
      setPage(1);
      setDocId(id);
      setText(fullText);
      setNotes((prev) => {
        if (prev[id]) return prev;
        const next = { ...prev, [id]: [] };
        saveNotes(next);
        return next;
      });
    } catch (err) {
      alert(
        `Could not open that PDF: ${err instanceof Error ? err.message : "unknown error"}`,
      );
    } finally {
      setLoadingPdf(false);
    }
  }, []);

  const updateNotes = useCallback((next: NoteVault) => {
    setNotes(next);
    saveNotes(next);
  }, []);

  const updateVault = useCallback((items: ListenItem[]) => {
    setVault(items);
    saveListenVault(items);
  }, []);

  const addNote = useCallback(
    (noteText: string) => {
      const note = {
        id: `${Date.now()}-${Math.random()}`,
        text: noteText,
        completed: false,
        createdAt: Date.now(),
      };
      setNotes((prev) => {
        const next = {
          ...prev,
          [docId]: [...(prev[docId] ?? []), note],
        };
        saveNotes(next);
        return next;
      });
    },
    [docId],
  );

  const handleAuth = useCallback(
    async (action: "login" | "signup", email: string, password: string) => {
      setAuthBusy(true);
      setAuthError(null);
      const result = await postAuth(action, email, password);
      if (!result.ok || !result.user) {
        setAuthError(result.error ?? "Authentication failed.");
        setAuthBusy(false);
        return false;
      }
      setUser(result.user);
      await pullAndMerge(result.user, latest.current.notes, latest.current.vault);
      setAuthBusy(false);
      return true;
    },
    [pullAndMerge],
  );

  const handleLogout = useCallback(async () => {
    await postLogout();
    setUser(null);
    setSyncStatus("local");
  }, []);

  function saveToVault() {
    const value = text.trim();
    if (!value) {
      alert("Nothing to save - load a PDF or paste some text first.");
      return;
    }
    updateVault([
      ...vault,
      {
        id: `${Date.now()}-${Math.random()}`,
        title: value.slice(0, 45) + (value.length > 45 ? "…" : ""),
        text: value,
        timestamp: Date.now(),
      },
    ]);
  }

  function startReadAloud() {
    if (!text.trim()) {
      alert("Load a PDF or paste some text first.");
      return;
    }
    setReaderOpen(true);
  }

  function startSpeedReading() {
    if (!text.trim()) {
      alert("Load a PDF or paste some text first.");
      return;
    }
    setSpeedOpen(true);
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] px-5 py-6 md:px-8">
      <header className="no-print mb-8 text-center">
        <h1 className="bg-gradient-to-r from-[#fde68a] via-[#f472b6] to-[#818cf8] bg-clip-text text-4xl font-extrabold tracking-tight text-transparent md:text-5xl">
          AI PDF Reader Pro
        </h1>
        <p className="mt-3 text-sm text-slate-400">
          Read aloud · Speed reading · Smart notes · AI summaries · Cloud sync
        </p>
      </header>

      <AuthPanel
        user={user}
        status={syncStatus}
        busy={authBusy}
        error={authError}
        onAuth={handleAuth}
        onLogout={handleLogout}
      />

      <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-[1fr_0.9fr]">
        <PdfPane
          doc={pdfDoc}
          name={pdfName}
          page={page}
          loading={loadingPdf}
          onPageChange={setPage}
          onOpenFile={openFile}
        />

        <div className="flex flex-col gap-7">
          <ReaderPanel
            text={text}
            onTextChange={setText}
            onReadAloud={startReadAloud}
            onSpeedRead={startSpeedReading}
            onSaveToVault={saveToVault}
          />
          <AiPanel text={text} docName={pdfName} />
          <NotesPanel vault={notes} docId={docId} onChange={updateNotes} />
          <VaultPanel items={vault} onChange={updateVault} onLoad={setText} />
        </div>
      </div>

      {readerOpen && (
        <ReadAloudOverlay
          text={text}
          onClose={() => setReaderOpen(false)}
          onTakeNote={addNote}
        />
      )}
      {speedOpen && (
        <SpeedReadingOverlay
          text={text}
          onClose={() => setSpeedOpen(false)}
          onTakeNote={addNote}
        />
      )}
    </main>
  );
}
