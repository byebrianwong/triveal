import type { Metadata, Viewport } from "next";
import { Shantell_Sans } from "next/font/google";
import "./globals.css";

// A variable font, so one file covers every weight.
const shantell = Shantell_Sans({
  variable: "--font-shantell",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Triveal",
  description:
    "A daily trivia game of counting-down clues. Guess early for glory, or wait for the giveaway.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  // An on-screen keyboard covers the page instead of shrinking it. This is
  // already the default in Chrome and Safari; naming it makes every browser
  // that reads it behave the same way, which StageFrame relies on to tell
  // when the keyboard is up.
  interactiveWidget: "resizes-visual",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${shantell.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
