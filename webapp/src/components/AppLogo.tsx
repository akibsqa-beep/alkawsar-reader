interface AppLogoProps {
  size?: number;
  className?: string;
}

export function AppLogo({ size = 32, className = '' }: AppLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 108 108"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <rect width="108" height="108" rx="24" fill="#0F766E" />
      <g transform="translate(5.4,5.4) scale(0.9)">
        <path
          fill="#FFFFFF"
          d="M54,32 C46,27 34,27 26,31 C24.3,31.8 23,33.5 23,35.4 L23,72.5 C23,75.2 25.6,77 28.2,76.1 C36,73.3 45.8,73.4 54,78 Z"
        />
        <path
          fill="#E6FFFA"
          d="M54,32 C62,27 74,27 82,31 C83.7,31.8 85,33.5 85,35.4 L85,72.5 C85,75.2 82.4,77 79.8,76.1 C72,73.3 62.2,73.4 54,78 Z"
        />
        <path fill="#0D9488" d="M52.8,31.5 L55.2,31.5 L55.2,78 L52.8,78 Z" />
        <path
          fill="#0F766E"
          fillOpacity="0.35"
          d="M31,42 L47,42 L47,44.5 L31,44.5 Z M31,49.5 L47,49.5 L47,52 L31,52 Z M31,57 L43,57 L43,59.5 L31,59.5 Z"
        />
        <path fill="#14B8A6" d="M67,29.5 L75,29.5 L75,54 L71,50 L67,54 Z" />
      </g>
    </svg>
  );
}
