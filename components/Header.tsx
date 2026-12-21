"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface Status {
  mock: boolean;
  loggedIn: boolean;
  llm: boolean;
}

export default function Header() {
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between gap-2 px-4 lg:max-w-5xl">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand text-base text-white">🌙</span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[15px] font-semibold">Plan Tonight</span>
            <span className="block truncate text-[11px] text-muted">a concept for Swiggy</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          {status?.mock && (
            <span title="Mock mode: sample data, no Swiggy login" className="rounded-full border border-line bg-page px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
              Demo data
            </span>
          )}
          {status && !status.mock && !status.loggedIn && (
            <a href="/api/auth/login" className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-white">
              Log in to Swiggy
            </a>
          )}
          {status && !status.mock && status.loggedIn && (
            <span className="flex items-center gap-1 text-xs text-muted">
              <span className="h-2 w-2 rounded-full bg-green-500" /> Swiggy
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
