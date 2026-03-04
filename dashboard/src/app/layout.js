import "./globals.css";

export const metadata = {
  title: "Hivemind — Mission Control",
  description: "Multi-agent development environment dashboard",
};

const NAV_ITEMS = [
  { href: "/", label: "Mission Control" },
  { href: "/screenshots", label: "Screenshots" },
  { href: "/milestones", label: "Milestones" },
];

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0a0a0f] text-slate-200 font-mono">
        <nav className="border-b border-slate-800 bg-[#0d0d1a] px-6 py-2 flex items-center gap-8">
          <div className="flex items-center gap-2">
            <span className="text-xl">🐝</span>
            <span className="text-lg font-bold tracking-wider text-amber-400">
              HIVEMIND
            </span>
          </div>
          <div className="flex gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3 py-1.5 text-sm rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
