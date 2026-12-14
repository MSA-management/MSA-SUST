// components/Navbar.jsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const links = [
  { href: "/", label: "Home" },
  { href: "/member", label: "Directory" },
  { href: "/events", label: "Events" },
  { href: "/committee", label: "Committee" },
  { href: "/about", label: "About" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-1 text-lg font-semibold">
          <span className="text-brand-blue">Mymensingh</span>
          <span className="text-neutral-500 dark:text-neutral-400">Student</span>
          <span className="text-brand-red">Association</span>
        </div>

        <div className="hidden items-center gap-6 md:flex">
          {links.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium ${
                  isActive
                    ? "text-brand-blue"
                    : "text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Link
            href="/signin"
            className="rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white"
          >
            Sign In / Sign Up
          </Link>
        </div>

        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-md text-neutral-600 md:hidden dark:text-neutral-300"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-neutral-200 px-4 pb-4 md:hidden dark:border-neutral-800">
          <div className="flex flex-col gap-3 pt-3">
            {links.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`text-sm font-medium ${
                    isActive
                      ? "text-brand-blue"
                      : "text-neutral-600 dark:text-neutral-300"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="flex items-center justify-between pt-2">
              <ThemeToggle />
              <Link
                href="/signin"
                onClick={() => setOpen(false)}
                className="rounded-md bg-brand-blue px-4 py-2 text-sm font-medium text-white"
              >
                Sign In / Sign Up
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}