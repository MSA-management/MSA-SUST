// components/Footer.jsx
import { Mail, Phone } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-neutral-500 sm:flex-row sm:px-6 dark:text-neutral-400">
        <p>&copy; {new Date().getFullYear()} Mymensingh Student Association. All rights reserved.</p>
        <div className="flex items-center gap-4">
          <a
            href="mailto:contact@msa.org"
            className="flex items-center gap-1.5 transition-colors hover:text-brand-blue"
          >
            <Mail size={14} />
            contact@msa.org
          </a>
          <a
            href="tel:+8801700000000"
            className="flex items-center gap-1.5 transition-colors hover:text-brand-blue"
          >
            <Phone size={14} />
            +880 1700-000000
          </a>
        </div>
      </div>
    </footer>
  );
}