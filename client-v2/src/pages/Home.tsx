// Pantalla shell equivalente a Home del cliente actual (App.js:69-73).
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-3xl font-bold tracking-tight">CypherDream</h1>
      <p className="text-muted-foreground">
        Un mercado de datos biológicos y una plataforma de servicios
        científicos.
      </p>
    </main>
  );
}
