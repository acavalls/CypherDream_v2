import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Standard shadcn/ui utility to merge classes.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
