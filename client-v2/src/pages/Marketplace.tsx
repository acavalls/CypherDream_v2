// Shell screen equivalent to Marketplace (App.js:81-87). In the current
// client it mounts the search forms (GenomicsForm/DicomForm); that
// arrives in Phase 8 (S-06).
export default function Marketplace() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
      <p className="mt-4 text-muted-foreground">
        Catalog and search pending business phases (S-02, S-06).
      </p>
    </main>
  );
}
