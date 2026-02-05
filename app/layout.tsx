import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "VerifiedMeasure — Enterprise DaaS Platform",
  description: "Data-as-a-Service lead distribution platform",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
