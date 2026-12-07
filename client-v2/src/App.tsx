import { Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import Home from "./pages/Home";
import Tutorial from "./pages/Tutorial";
import Marketplace from "./pages/Marketplace";
import DatasetDetail from "./pages/DatasetDetail";
import Profile from "./pages/Profile";
import PublishDataset from "./pages/PublishDataset";
import MyDatasets from "./pages/MyDatasets";
import { SessionProvider, useSession } from "./session";
import { PauseProvider } from "./hooks/usePaused";
import PausedBanner from "./components/emergency/PausedBanner";
import { Button } from "./components/ui/button";
import Layout from "./components/layout/Layout";

// Routes equivalent to the current client (App.js:69-124): Home (/),
// Tutorial (/tutorial), Marketplace (/marketplace) and Profile (/profile).
// Phase 1 (S-01): wallet session with handled failures (A-18) and
// role operations (FR-001..FR-013).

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
        <span className="flex-1">{session.message ?? "Wallet not connected."}</span>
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
          {session.state === "no-wallet" ? "Retry" : "Connect wallet"}
        </Button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <PauseProvider>
          <Layout>
            <SessionBanner />
            <PausedBanner />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/tutorial" element={<Tutorial />} />
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/marketplace/:id" element={<DatasetDetail />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/vendor/publish" element={<PublishDataset />} />
              <Route path="/vendor/datasets" element={<MyDatasets />} />
            </Routes>
          </Layout>
        </PauseProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
