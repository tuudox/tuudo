import { useEffect, useRef } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

export function PwaStatus() {
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, swRegistration) => {
      registration.current = swRegistration ?? null;
      void swRegistration?.update().catch(() => {});
    },
  });

  useEffect(() => {
    const checkForUpdate = () => {
      if (document.visibilityState === "visible") {
        void registration.current?.update().catch(() => {});
      }
    };
    window.addEventListener("focus", checkForUpdate);
    window.addEventListener("online", checkForUpdate);
    document.addEventListener("visibilitychange", checkForUpdate);
    return () => {
      window.removeEventListener("focus", checkForUpdate);
      window.removeEventListener("online", checkForUpdate);
      document.removeEventListener("visibilitychange", checkForUpdate);
    };
  }, []);
  if (!needRefresh && !offlineReady) return null;
  return (
    <aside className={`pwa-notice ${needRefresh ? "" : "offline-confirmation"}`} aria-label="Aplicativo" role="status">
      <p>
        {needRefresh
          ? "Uma nova versão está disponível. Guarde suas alterações antes de atualizar."
          : "Interface pronta para abrir sem internet. Login e tarefas da conta precisam de conexão."}
      </p>
      {needRefresh && (
        <button
          className="primary"
          onClick={() => void updateServiceWorker(true)}
        >
          Atualizar agora
        </button>
      )}
      <button
        className="capture"
        onClick={() => {
          setNeedRefresh(false);
          setOfflineReady(false);
        }}
      >
        Fechar
      </button>
    </aside>
  );
}
