import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black">
            <span className="text-xs font-bold text-white">V</span>
          </span>
          <span className="text-sm font-semibold tracking-tight text-gray-900">
            Veloce
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 pb-20 pt-8">{children}</main>
    </div>
  );
}
