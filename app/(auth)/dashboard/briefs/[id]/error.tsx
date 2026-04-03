"use client";
// Client: Next.js error boundary — receives error + reset from the framework

import { useEffect } from "react";

export default function BriefDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Brief detail error]", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 p-10 text-center">
      <p className="mb-1 text-sm font-semibold text-red-700">
        Failed to load this brief
      </p>
      <p className="mb-4 text-xs text-red-500">{error.message}</p>
      <button
        onClick={reset}
        className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
      >
        Try again
      </button>
    </div>
  );
}
