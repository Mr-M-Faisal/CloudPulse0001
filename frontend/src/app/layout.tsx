import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "CloudPulse", description: "Website and API uptime monitoring" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
