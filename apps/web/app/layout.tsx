import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = {
  title: "Property SaaS Platform",
  description: "Cloud-native multi-tenant property management platform"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="container topbar-inner">
            <Link href="/" className="brand">
              NyumbaHub
            </Link>
            <nav className="nav">
              <Link href="/">Homes for Rent</Link>
              <Link href="/auth">Login / Register</Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
