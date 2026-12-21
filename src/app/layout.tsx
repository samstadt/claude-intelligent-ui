import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";

// Variable Inter (no fixed weights), so the theme's in-between weights
// (440, 560, 640) render as set.
const inter = Inter({
  subsets: ["latin"],
});

const description =
  "Ask anything and get an interactive answer instead of text: maps, photos, charts, drawings and working tools, written by Claude in OpenUI.";

export const metadata: Metadata = {
  title: "Claude Intelligent UI",
  description,
  openGraph: { title: "Claude Intelligent UI", description, type: "website" },
  twitter: { card: "summary_large_image", title: "Claude Intelligent UI", description },
};

const THEME_SCRIPT = `try{var m=JSON.parse(localStorage.getItem("openui-theme-mode")||"null");if(m==="light"||m==="dark"){document.documentElement.setAttribute("data-openui-theme",m);document.documentElement.style.colorScheme=m}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        {/* Apply a saved Light or Dark choice before the page draws, so a dark chat doesn't
            flash white. The same key and attribute as OpenUI's useThemeModePreference. */}
        <Script id="theme-mode" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        {children}
      </body>
    </html>
  );
}
