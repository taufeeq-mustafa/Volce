"use client";
// Client: useState, useEffect SSE subscription, optimistic POST

import { useState, useEffect, useRef } from "react";
import type { EventWithActor } from "@/lib/types";

interface NoteItem {
  id: string;
  content: string;
  actorId: string | null;
  actorName: string | null;
  createdAt: string;
  optimistic?: boolean;
}

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Avatar({ name }: { name: string | null }) {
  const initials = name
    ? name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : "?";
  return (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-600">
      {initials}
    </span>
  );
}

interface Props {
  events: EventWithActor[];
  briefId: string;
  currentUserId: string;
}

export function NotesThread({ events, briefId, currentUserId }: Props) {
  const [notes, setNotes] = useState<NoteItem[]>(() =>
    events.map((e) => ({
      id: e.id,
      content: (e.payload as Record<string, string>).content ?? "",
      actorId: e.actorId,
      actorName: e.actor?.name ?? null,
      createdAt: e.createdAt.toString(),
    }))
  );
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // SSE — append notes from other users in real-time
  useEffect(() => {
    const es = new EventSource("/api/sse");

    es.onmessage = (e: MessageEvent<string>) => {
      let event: Record<string, unknown>;
      try {
        event = JSON.parse(e.data) as Record<string, unknown>;
      } catch {
        return;
      }

      if (
        event.type === "NEW_NOTE" &&
        event.briefId === briefId
      ) {
        const note = event.note as NoteItem;
        // Ignore if it's our own note (already appended optimistically)
        if (note.actorId === currentUserId) return;
        setNotes((prev) => [...prev, note]);
      }
    };

    return () => es.close();
  }, [briefId, currentUserId]);

  // Scroll to bottom when notes update
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [notes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;

    setSubmitting(true);
    setError(null);

    // Optimistic append
    const tempId = `optimistic-${Date.now()}`;
    const optimisticNote: NoteItem = {
      id: tempId,
      content,
      actorId: currentUserId,
      actorName: "You",
      createdAt: new Date().toISOString(),
      optimistic: true,
    };
    setNotes((prev) => [...prev, optimisticNote]);
    setDraft("");

    try {
      const res = await fetch(`/api/briefs/${briefId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (!res.ok) throw new Error("Failed to save note");

      const json = await res.json() as { data: { id: string; createdAt: string } };

      // Replace optimistic entry with real one
      setNotes((prev) =>
        prev.map((n) =>
          n.id === tempId
            ? { ...n, id: json.data.id, createdAt: json.data.createdAt, optimistic: false }
            : n
        )
      );
    } catch {
      // Revert
      setNotes((prev) => prev.filter((n) => n.id !== tempId));
      setDraft(content);
      setError("Failed to save note. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-gray-700">
          Notes{notes.length > 0 && <span className="ml-1.5 text-gray-400">({notes.length})</span>}
        </h3>
      </div>

      {/* Thread */}
      <div className="max-h-80 overflow-y-auto px-5 py-4 space-y-4">
        {notes.length === 0 && (
          <p className="text-sm text-gray-400 italic">No notes yet. Be the first.</p>
        )}

        {notes.map((note) => (
          <div
            key={note.id}
            className={`flex gap-3 ${note.optimistic ? "opacity-60" : ""}`}
          >
            <Avatar name={note.actorName} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-semibold text-gray-800">
                  {note.actorName ?? "Unknown"}
                </span>
                <span className="text-xs text-gray-400">{formatDate(note.createdAt)}</span>
              </div>
              <p className="mt-0.5 text-sm text-gray-700 whitespace-pre-wrap break-words">
                {note.content}
              </p>
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Compose */}
      <div className="border-t border-gray-100 px-5 py-4">
        {error && (
          <p role="alert" className="mb-2 text-xs text-red-600">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={2}
            placeholder="Add a note… (Cmd+Enter to submit)"
            aria-label="New note"
            disabled={submitting}
            className="flex-1 resize-none rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-gray-400 focus:ring-2 focus:ring-black/10 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="self-end rounded-lg bg-black px-3 py-2 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "…" : "Add"}
          </button>
        </form>
      </div>
    </div>
  );
}
