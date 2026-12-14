import { Link } from "@tanstack/react-router";
import { Mail, Phone } from "lucide-react";

/** Same contact details as the Contact page (placeholders until confirmed). */
const EMAIL = "office@msa.org.bd";
const PHONE = "+880 1711 000 000";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-background">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <p>&copy; {new Date().getFullYear()} Mymensingh Student Association. All rights reserved.</p>
        <div className="flex flex-wrap items-center justify-center gap-x-4">
          <Link to="/about" className="flex min-h-11 items-center transition-colors hover:text-brand-blue">
            About us
          </Link>
          <Link to="/contact" className="flex min-h-11 items-center transition-colors hover:text-brand-blue">
            Contact
          </Link>
          <a
            href={`mailto:${EMAIL}`}
            className="flex min-h-11 items-center gap-1.5 transition-colors hover:text-brand-blue"
          >
            <Mail className="size-3.5" />
            {EMAIL}
          </a>
          <a
            href={`tel:${PHONE.replace(/\s/g, "")}`}
            className="flex min-h-11 items-center gap-1.5 transition-colors hover:text-brand-blue"
          >
            <Phone className="size-3.5" />
            {PHONE}
          </a>
        </div>
      </div>
    </footer>
  );
}
