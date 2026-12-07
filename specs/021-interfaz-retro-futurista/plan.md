# Plan técnico — Interfaz retro-futurista (Fase 10)

**Spec**: `specs/021-interfaz-retro-futurista/spec.md`
**Stack**: Tailwind v3.4 + shadcn/ui mínimo + React 19 + Vite + TypeScript.

## Enfoque

1. **Tokens en CSS (v3, no v4).** La skill de design system es v4; se adapta al
   patrón v3: variables HSL en `@layer base` y mapeo en `tailwind.config.js`.
   Tema oscuro por defecto con `darkMode: ["class"]` y `class="dark"` en
   `<html>`.
2. **Tema por tokens.** Al redefinir `--background`, `--foreground`,
   `--primary`, `--accent`, `--card`, `--border`, `--ring`, etc., los
   componentes existentes (`Button`, `Card`, paneles) heredan el look sin
   tocar su lógica ni sus textos.
3. **Shell.** `components/layout/Layout.tsx` con `Navbar` y `Footer`; se
   integra en `App.tsx` conservando los banners globales.
4. **Home y Tutorial.** Se reconstruyen (eran placeholders) reutilizando
   assets y textos; Tutorial se redacta al comportamiento actual.
5. **Restyle del resto.** Ajustes de contenedores/clases en páginas y paneles;
   **no** se alteran cadenas ni `aria` asertados.

## Paleta (HSL, v3)

| Token | Valor HSL | Aprox. hex |
|---|---|---|
| background | `261 61% 11%` | `#170b2e` |
| foreground | `260 100% 97%` | `#f3e9ff` |
| primary (neón magenta) | `300 92% 72%` | `#F975F7` |
| primary-foreground | `261 61% 11%` | `#170b2e` |
| accent (azul eléctrico) | `212 100% 42%` | `#0064d6` |
| accent-foreground | `0 0% 100%` | `#ffffff` |
| secondary | `261 58% 20%` | `#2a1550` |
| muted | `261 40% 18%` | `#261441` |
| muted-foreground | `260 30% 72%` | `#ad9ec9` |
| card | `261 50% 14%` | `#1f0f3d` |
| border / input | `261 40% 30%` | `#4a2e73` |
| ring | `300 92% 72%` | `#F975F7` |

Utilidades extra (en `index.css`): `.text-gradient`, `.bg-grid`, `.glow`,
`.glow-blue`, `.scanlines`, `.glass`.

## Tipografías

- Display: **Orbitron** (aproximación libre más cercana a Alien League).
- Cuerpo: **Inter**.
- Se cargan con `<link>` de Google Fonts en `index.html`, con pilas de
  respaldo del sistema para entornos sin red.

## Archivos

- `client-v2/src/index.css` — tokens + utilidades.
- `client-v2/tailwind.config.js` — fuentes, animaciones, sombras, colores.
- `client-v2/index.html` — fuentes, `lang`, `class="dark"`.
- `client-v2/public/brand/*` — copia de assets originales.
- `client-v2/src/components/layout/{Layout,Navbar,Footer}.tsx`.
- `client-v2/src/App.tsx` — monta `Layout`.
- `client-v2/src/pages/{Home,Tutorial}.tsx` — reconstruidas.
- Páginas/paneles restantes — ajustes de clases (sin tocar textos).

## Riesgos y mitigaciones

- **Tests asertan textos/aria**: restyle de clases y contenedores; no renombrar
  etiquetas. Verificación con Vitest tras cada bloque.
- **Tailwind v3 vs skill v4**: aplicar el equivalente v3 (config + variables).
- **Redes sin acceso a Google Fonts**: pilas de respaldo del sistema.
- **Assets con posible licencia de stock**: se reutilizan tal cual, sin
  redistribución nueva; si se detecta problema de licencia, se registra en el
  registro de anomalías y se sustituyen por alternativas propias.

## Verificación

- `npm test` en `client-v2/` (Vitest).
- `npm run build` en `client-v2/`.
- `npm test` en la raíz (árbitro, 235/235).
- Pasada visual con la demo local (Hardhat 8545 + Vite 5173 + catalog-api 3002).
