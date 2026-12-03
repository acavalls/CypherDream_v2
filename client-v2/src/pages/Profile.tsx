// Pantalla shell equivalente a Profile (App.js:89-97). En el cliente
// actual enruta por rol (Admin/DataOwner/Buyer, Profile.js:13-32); eso
// llega en la Fase 1 (S-01).
export default function Profile() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold tracking-tight">Perfil</h1>
      <p className="mt-4 text-muted-foreground">
        Roles y operativa pendientes de la Fase 1 (S-01).
      </p>
    </main>
  );
}
