"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

export const rupee = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(28,28,30,0.04),0_4px_16px_rgba(28,28,30,0.06)] ${className}`}>{children}</div>;
}

export function Button({
  variant = "primary",
  className = "",
  loading,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; loading?: boolean }) {
  const styles = {
    primary: "bg-brand text-white shadow-[0_6px_16px_-6px_rgba(252,128,25,0.8)] hover:bg-brand-dark disabled:bg-brand/50 disabled:shadow-none",
    secondary: "border border-brand text-brand bg-white hover:bg-brand-soft disabled:opacity-50",
    ghost: "text-muted hover:text-ink",
  }[variant];
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition active:scale-[0.98] ${styles} ${className}`}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </button>
  );
}

export function BudgetBadge({ within, over }: { within: boolean; over: number }) {
  return within ? (
    <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">Within budget</span>
  ) : (
    <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">{rupee(over)} over</span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
      {message}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function SourceTag({ source }: { source: "live" | "mock" }) {
  return source === "live" ? (
    <span className="text-[10px] font-medium uppercase tracking-wide text-green-700">Live · Swiggy MCP</span>
  ) : (
    <span className="text-[10px] font-medium uppercase tracking-wide text-muted">Sample data</span>
  );
}

export function StepDots({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <div className="mb-3 flex items-center gap-1.5" aria-label={`Step ${step} of 4`}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={`h-1.5 rounded-full transition-all ${i <= step ? "w-6 bg-brand" : "w-3 bg-line"}`} />
      ))}
    </div>
  );
}

export function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="rise w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal>
        {children}
      </div>
    </div>
  );
}
