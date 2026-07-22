"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  SlidersHorizontal,
  LineChart,
  Search,
  Database,
  Settings as SettingsIcon,
  Sparkles,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Strategy builder", href: "/builder", icon: SlidersHorizontal },
  { label: "Results", href: "/results", icon: LineChart },
  { label: "Trade explorer", href: "/trades", icon: Search },
  { label: "Data manager", href: "/data", icon: Database },
  { label: "Settings", href: "/settings", icon: SettingsIcon },
  { label: "Coming soon", href: "/coming-soon", icon: Sparkles },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <nav className="w-56 shrink-0 border-r border-border bg-panel flex flex-col">
      <div className="px-5 py-5 text-lg font-semibold tracking-tight text-text">
        J&apos;s AlphaLab
      </div>
      <div className="flex flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
                active
                  ? "bg-accent-pill-bg text-accent-pill-text"
                  : "text-text-secondary hover:bg-hover hover:text-text"
              }`}
            >
              <Icon size={16} strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
