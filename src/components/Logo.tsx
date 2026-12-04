/** Our own mark: a page on a blue tile (same drawing as app/icon.svg). */
export function Logo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <rect width="32" height="32" rx="7" fill="#2563eb" />
      <path d="M9 6h9l6 6v14H9z" fill="#fff" />
      <path d="M18 6v6h6z" fill="#bfdbfe" />
      <path d="M12 16h9M12 20h9M12 23h5" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
