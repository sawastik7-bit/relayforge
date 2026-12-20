import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { GitBranch, Radar, Repeat2, ShieldCheck } from "lucide-react";

const highlights = [
  {
    icon: GitBranch,
    title: "Endpoints per project",
    body: "Register any HTTPS receiver and route events to it immediately.",
  },
  {
    icon: Repeat2,
    title: "Retries with backoff",
    body: "BullMQ workers retry transient 5xx, 408 and 429 responses automatically.",
  },
  {
    icon: Radar,
    title: "Attempt-level records",
    body: "Every attempt stores its status code, response body and duration.",
  },
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-1 flex min-h-full">
      {/* Narrative panel */}
      <div className="relative hidden w-[46%] max-w-[560px] flex-col justify-between border-r border-line bg-surface/60 p-10 lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(circle at 30% 15%, black, transparent 78%)",
          }}
          aria-hidden
        />

        <Link to="/login" className="relative flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
            <rect width="32" height="32" rx="9" fill="#14161f" />
            <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="#2b3141" />
            <path
              d="M9 20.5 15 11l3.4 5.6L21.5 12l1.9 8.5"
              fill="none"
              stroke="#8b7cff"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="9" cy="20.5" r="2.1" fill="#8b7cff" />
            <circle cx="23.4" cy="20.5" r="2.1" fill="#5c6cf5" />
          </svg>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">RelayForge</span>
        </Link>

        <div className="relative">
          <h1 className="max-w-md text-[26px] font-semibold leading-[1.22] tracking-[-0.028em] text-ink">
            Webhook delivery that you can actually debug.
          </h1>
          <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-ink-3">
            RelayForge ingests your events, fans them out to every active endpoint and records each
            attempt with its status code, response body and duration.
          </p>

          <ul className="mt-8 space-y-4">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-brand-ink">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[12.5px] font-medium text-ink-2">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-3">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-1.5 text-[11px] text-ink-3">
          <ShieldCheck className="h-3.5 w-3.5 text-ok/80" />
          Passwords hashed with Argon2 · project keys hashed with SHA-256
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[380px]">{children}</div>
      </div>
    </div>
  );
}
