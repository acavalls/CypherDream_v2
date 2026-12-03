import { Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import Home from "./pages/Home";
import Tutorial from "./pages/Tutorial";
import Marketplace from "./pages/Marketplace";
import Profile from "./pages/Profile";
import { SessionProvider, useSession } from "./session";
import { Button } from "./components/ui/button";

// Rutas equivalentes al cliente actual (App.js:69-124): Home (/),
// Tutorial (/tutorial), Marketplace (/marketplace) y Profile (/profile).
// Fase 1 (S-01): sesión de cartera con fallos gestionados (A-18) y
// operativa de roles (FR-001..FR-013).

const queryClient = new QueryClient();

function SessionBanner() {
  const session = useSession();
  const [connecting, setConnecting] = useState(false);

  if (session.state === "connected") return null;

  return (
    <div
      role="alert"
      className="border-b bg-muted/40 px-4 py-2 text-sm text-foreground"
    >
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <span className="flex-1">{session.message ?? "Cartera no conectada."}</span>
        <Button
          size="sm"
          variant="outline"
          disabled={connecting}
          onClick={() => {
            setConnecting(true);
            session.retry();
            setConnecting(false);
          }}
        >
          {session.state === "no-wallet" ? "Reintentar" : "Conectar cartera"}
        </Button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <div className="min-h-screen bg-background text-foreground">
          <SessionBanner />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tutorial" element={<Tutorial />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </div>
      </SessionProvider>
    </QueryClientProvider>
  );
}
