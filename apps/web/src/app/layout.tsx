import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader";
import "./globals.css";
import "./studio.css";

export const metadata: Metadata = {
  title: "Kairo — AI coding agent",
  description:
    "Bring your own model to Kairo. Work on GitHub repositories in a cloud sandbox and review changes in a pull request.",
  icons: { icon: "/mark.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
