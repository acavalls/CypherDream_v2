import Logo from "@/components/brand/Logo";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-border/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 text-center text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <Logo className="h-10 w-10" imgClassName="opacity-90" />
          <span className="font-display tracking-[0.2em] text-foreground">
            CYPHERDREAM
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 sm:items-end sm:text-right">
          <p>© {new Date().getFullYear()}</p>
        </div>
      </div>
    </footer>
  );
}
