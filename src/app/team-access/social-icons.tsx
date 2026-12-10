// Small Instagram and Facebook logos for the Socials card and the client page.

export function PlatformIcon({ platform, size = 16 }: { platform: "instagram" | "facebook"; size?: number }) {
  if (platform === "facebook") {
    return (
      <svg className="ax-platform" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Facebook">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path fill="#fff" d="M13.4 24v-8.4h2.8l.4-3.3h-3.2v-2.1c0-.9.3-1.6 1.6-1.6h1.7V5.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.2v3.3H10V24h3.4z" />
      </svg>
    );
  }
  return (
    <svg className="ax-platform" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Instagram">
      <defs>
        <radialGradient id="ax-ig" cx="0.3" cy="1.07" r="1.3">
          <stop offset="0" stopColor="#FFDD55" />
          <stop offset="0.1" stopColor="#FFDD55" />
          <stop offset="0.5" stopColor="#FF543E" />
          <stop offset="1" stopColor="#C837AB" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="url(#ax-ig)" />
      <rect x="5" y="5" width="14" height="14" rx="4" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="16.3" cy="7.7" r="1.1" fill="#fff" />
    </svg>
  );
}
