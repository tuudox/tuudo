import { useEffect, useRef } from "react";

export function CaptureDialog({
  onClose,
  onSave,
  busy = false,
  error = "",
  cloud = false,
  onRetry,
}: {
  onClose: () => void;
  onSave: (title: string) => void | Promise<void>;
  busy?: boolean;
  error?: string;
  cloud?: boolean;
  onRetry?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="capture-title"
      className="modal"
      onCancel={(event) => {
        if (busy) event.preventDefault();
        else onClose();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const title = String(
            new FormData(event.currentTarget).get("title") || "",
          ).trim();
          if (title && !busy) void onSave(title);
        }}
      >
        <span className="eyebrow">TIRE DA CABEÇA</span>
        <h2 id="capture-title">O que você quer lembrar?</h2>
        <label htmlFor="title">Sua tarefa ou ideia</label>
        <input
          id="title"
          name="title"
          autoFocus
          required
          maxLength={160}
          placeholder="Reservar um tempo para caminhar"
          disabled={busy}
        />
        <p>
          {cloud
            ? "Salvo na sua conta TUUDO. Requer conexão."
            : "Salvo somente neste navegador."}
        </p>
        {error && (
          <div className="form-error" role="alert">
            <p>{error}</p>
            <button type="button" className="capture" onClick={onRetry}>
              Recarregar tarefas
            </button>
          </div>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="capture"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </button>
          <button
            className="primary"
            type="submit"
            disabled={busy || Boolean(error)}
          >
            {busy ? "Salvando…" : "Guardar ideia"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
