import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
// Utilidad estándar de shadcn/ui para combinar clases.
export function cn(...inputs) {
    return twMerge(clsx(inputs));
}
