import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trend Importer",
  description:
    "Upload a JSON, CSV, or SQLite file and view it as a WebIQ-style trend widget.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
