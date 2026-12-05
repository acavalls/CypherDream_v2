// Shell screen equivalent to Home of the current client (App.js:69-73).
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-3xl font-bold tracking-tight">CypherDream</h1>
      <p className="text-muted-foreground">
        A biological data marketplace and a scientific services platform.
      </p>
    </main>
  );
}
