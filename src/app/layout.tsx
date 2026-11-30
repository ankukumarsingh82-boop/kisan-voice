import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Kisan Voice — Your voice. Your next step.",
  description:
    "A Hindi-first demonstration of patient farmer assistance, document preparation and clearer next steps.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
