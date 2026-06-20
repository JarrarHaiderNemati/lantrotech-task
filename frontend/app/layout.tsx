import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sparkboard — Ideas that move us forward",
  description: "Employee idea submission and collaboration platform"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
