import type { Metadata } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

// Ledger direction fonts (self-hosted via next/font/google — no layout
// shift, no render-blocking @import). The generated CSS variables are
// exposed under the SAME custom-property names the design system's theme
// tokens expect (`--font-stack-jakarta` / `--font-stack-plexmono`), so
// `globals.css` and every component CSS Module can reference them without
// knowing they were loaded this way instead of the source's raw @import.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-stack-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-stack-plexmono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

// Inline flash-of-wrong-theme-prevention script, ported verbatim from the
// design system's readme.md "For SSR in Next.js" section. Must run before
// React hydrates, so it's a plain inline <script>, not an effect. Sets the
// real dark-mode selector confirmed from themes/ledger-dark.css:
// `[data-mode="dark"]` (NOT `[data-theme="dark"]`).
const themeInitScript = `(function(){try{var m=localStorage.getItem('bp-color-mode')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');if(m==='dark')document.documentElement.setAttribute('data-mode','dark')}catch(e){}})()`;

export const metadata: Metadata = {
  title: "BookePaid",
  description: "Cost and margin intelligence for independent food businesses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Material Symbols Rounded isn't in next/font/google's catalog, so
            it's loaded from the Google Fonts CDN directly, matching the
            source design system's own approach for this one face. */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,300..700,0..1,0&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
