/** Wordmark: a folded A4 sheet with one highlighted line — the product in one glyph. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <svg width="20" height="26" viewBox="0 0 20 26" aria-hidden>
        <path d="M1 1h12.5L19 6.5V25H1z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M13.5 1v5.5H19" fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="3.5" y="11" width="12" height="3.5" rx="0.5" fill="var(--marker)" />
        <path d="M5 12.75h9M5 18h9M5 21.5h6" stroke="var(--ink)" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      <span style={{ fontWeight: 700, fontSize: 17, letterSpacing: "-0.02em", color: "var(--ink)" }}>CVcraft</span>
    </span>
  );
}
