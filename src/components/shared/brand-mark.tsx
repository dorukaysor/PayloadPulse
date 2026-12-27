export function BrandMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="5"
        style={{ fill: "var(--surface-elevated)", stroke: "var(--border-strong)" }}
        strokeWidth="1.25"
      />
      <path
        d="M6 12h2.75l1.75-4 2.75 8 1.75-4H18"
        style={{ stroke: "var(--accent)" }}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
