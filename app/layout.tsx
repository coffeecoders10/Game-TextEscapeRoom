import type { Metadata, Viewport } from "next";
import { Literata, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const story = Literata({ variable: "--font-story", subsets: ["latin"], style: ["normal", "italic"] });
const ui = Schibsted_Grotesk({ variable: "--font-ui", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "EscapeToday: a new escape room every day",
  description: "A daily conversational escape room. Explore, deduce and talk your way out.",
};

export const viewport: Viewport = {
  themeColor: "#201a26",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The room's theme is set on <html> from the client after storage is read.
    <html lang="en" className={`${story.variable} ${ui.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
