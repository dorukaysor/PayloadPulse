import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShellProviders } from "@/components/shared/app-shell-providers";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Webhook & AI agent drift linter`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: `${SITE_NAME} — Webhook & AI agent drift linter`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 675,
        alt: "PayloadPulse — Webhook & AI agent drift linter",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Webhook & AI agent drift linter`,
    description: SITE_DESCRIPTION,
    images: ["/og-image.jpg"],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem('pp-theme-mode');var a=localStorage.getItem('pp-theme-accent');var d=document.documentElement;if(m==='light'){d.classList.remove('dark');}else{d.classList.add('dark');}if(a){d.setAttribute('data-accent',a);}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-accent="emerald"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-accent-soft selection:text-accent-text">
        <AppShellProviders>{children}</AppShellProviders>
      </body>
    </html>
  );
}
