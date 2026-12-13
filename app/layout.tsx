export const metadata = { title: "vercel-ai-next: a 1Claw scoped-agent chat" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#111", color: "#eee", font: "16px/1.5 system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
