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
    <header className="sticky top-0 z-20 bg-brand text-white shadow-[0_2px_12px_rgba(252,128,25,0.35)]">
      <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between gap-2 px-4 lg:max-w-5xl">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-base text-brand shadow-sm">🌙</span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[16px] font-extrabold tracking-tight">Plan Tonight</span>
            <span className="block truncate text-[11px] font-medium text-white/80">a concept for Swiggy</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          {status?.mock && (
            <span title="Mock mode: sample data, no Swiggy login" className="rounded-full border border-white/40 bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Demo data
            </span>
          )}
          {status && !status.mock && !status.loggedIn && (
            <a href="/api/auth/login" className="rounded-full bg-white px-3 py-1 text-xs font-bold text-brand">
              Log in to Swiggy
            </a>
          )}
          {status && !status.mock && status.loggedIn && (
            <span className="flex items-center gap-1 text-xs font-medium text-white">
              <span className="h-2 w-2 rounded-full bg-green-300" /> Swiggy
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
