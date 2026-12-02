import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Utilidad estándar de shadcn/ui para combinar clases.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
