"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/" },
  { label: "Strategy builder", href: "/builder" },
  { label: "Results", href: "/results" },
  { label: "Trade explorer", href: "/trades" },
  { label: "Data manager", href: "/data" },
  { label: "Settings", href: "/settings" },
  { label: "Coming soon", href: "/coming-soon" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <nav className="w-56 shrink-0 border-r border-border bg-page flex flex-col">
      <div className="px-5 py-5 text-lg font-semibold tracking-tight text-text">
        J&apos;s AlphaLab
      </div>
      <div className="flex flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-accent-pill-bg text-accent-pill-text"
                  : "text-text-secondary hover:bg-card hover:text-text"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
