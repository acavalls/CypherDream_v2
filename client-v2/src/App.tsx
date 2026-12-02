import { Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Tutorial from "./pages/Tutorial";
import Marketplace from "./pages/Marketplace";
import Profile from "./pages/Profile";

// Shell de la Fase 0: cuatro rutas equivalentes al cliente actual
// (FR-007). Sin lógica de negocio.
export default function App() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/tutorial" element={<Tutorial />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </div>
  );
}
