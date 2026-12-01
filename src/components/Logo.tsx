export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#0A0A0A" />
      <rect x="13" y="5" width="6" height="22" rx="2" fill="#fff" />
      <rect x="13" y="9" width="6" height="4" fill="#7FCBC4" />
      <rect x="13" y="17" width="6" height="4" fill="#D98C93" />
    </svg>
  );
}
