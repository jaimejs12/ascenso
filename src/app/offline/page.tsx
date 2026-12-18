export default function OfflinePage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-5">
      <div className="sys-panel p-6">
        <p className="sys-tag">[SISTEMA] SIN CONEXIÓN</p>
        <p className="mt-2">
          Abre Ascenso una vez con internet para guardar la app en el móvil. Después podrás registrar misiones sin
          cobertura y se sincronizarán solas al volver la conexión.
        </p>
      </div>
    </main>
  );
}
