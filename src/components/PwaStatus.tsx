import { useRegisterSW } from "virtual:pwa-register/react";

export function PwaStatus() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();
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
