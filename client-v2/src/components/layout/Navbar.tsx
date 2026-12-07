import { Link, NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import Logo from "@/components/brand/Logo";

// Retro-futurist top navigation (Fase 10, spec 021). Labels are rendered in
// uppercase so they stay distinct from the page headings asserted by tests
// (e.g. Home's "CypherDream", Tutorial's "Tutorial").
const LINKS = [
  { to: "/", label: "HOME", end: true },
  { to: "/tutorial", label: "TUTORIAL" },
  { to: "/marketplace", label: "MARKETPLACE" },
  { to: "/profile", label: "PROFILE" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 glass">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4"
      >
        <Link
          to="/"
          aria-label="CypherDream home"
          className="flex items-center gap-3"
        >
          <Logo className="h-11 w-11" />
          <span className="font-display text-sm font-bold tracking-[0.3em] text-gradient">
            CYPHERDREAM
          </span>
        </Link>

        <ul className="flex items-center gap-1 sm:gap-2">
          {LINKS.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-2 font-display text-[0.7rem] tracking-[0.18em] transition-colors hover:text-primary",
                    isActive ? "text-primary" : "text-muted-foreground"
                  )
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
