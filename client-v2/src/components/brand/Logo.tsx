import { cn } from "@/lib/utils";

// Circular brand badge (Fase 10 follow-up). The source logo is trimmed to its
// artwork and placed on a soft white disc; `mix-blend-multiply` removes the
// rectangle seam and `rounded-full overflow-hidden` gives the circular edge.
// `object-contain` keeps the whole wordmark visible while the trimmed asset
// makes the drawing fill the disc width. Decorative: the "CYPHERDREAM"
// wordmark carries the accessible name.
export default function Logo({
  className,
  imgClassName,
}: {
  className?: string;
  imgClassName?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-fuchsia-50 via-white to-indigo-100 ring-1 ring-primary/40 shadow-neon",
        className
      )}
    >
      <img
        src="/brand/logo-badge.png"
        alt=""
        className={cn(
          "h-full w-full object-contain p-0.5 mix-blend-multiply",
          imgClassName
        )}
      />
    </span>
  );
}
