export function GoodyMascot({
  size = 38,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="20" fill="#16794C" />
      <circle cx="32" cy="34" r="20" fill="#C8F568" fillOpacity="0.22" />
      <path
        d="M17 37C27 35 34 25 37 14C46 23 50 32 46 42C41 54 23 55 15 46C12 43 12 40 17 37Z"
        fill="#FFFFFF"
      />
      <path
        d="M21 48C28 39 35 33 46 27"
        stroke="#C8F568"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="29" cy="30.5" r="2.2" fill="#172B21" />
      <circle cx="38" cy="31.5" r="2.2" fill="#172B21" />
      <path
        d="M31 35C32.4 36.8 34.8 36.8 36.2 35"
        stroke="#172B21"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="25.8" cy="33.8" r="2.1" fill="#FF8C6B" fillOpacity="0.85" />
      <circle cx="40.6" cy="34.8" r="2.1" fill="#FF8C6B" fillOpacity="0.85" />
    </svg>
  );
}
