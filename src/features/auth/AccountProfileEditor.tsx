import { useState } from "react";
import { Check, UserRound } from "lucide-react";
import { useAuth } from "./auth-state";

export function AccountProfileEditor() {
  const auth = useAuth();
  const [draft, setDraft] = useState({ profileName: auth.profileName, name: auth.profileName === "Minha vida, em ordem" ? "" : auth.profileName });
  const name = draft.profileName === auth.profileName ? draft.name : auth.profileName === "Minha vida, em ordem" ? "" : auth.profileName;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setMessage(""); setSaving(true);
    try {
      await auth.saveProfileName(name);
      setMessage("Nome atualizado no TUUDO.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar o nome.");
    } finally { setSaving(false); }
  }
  return <section className="account-profile-editor" aria-labelledby="account-profile-title">
    <div className="account-profile-heading"><span className="account-profile-icon"><UserRound size={21}/></span><div><span className="eyebrow">PERFIL</span><h2 id="account-profile-title">Seu nome no TUUDO</h2><p>O nome aparece no perfil e nas áreas do aplicativo.</p></div></div>
    <form onSubmit={submit}>
      <label htmlFor="tuudo-profile-name">Nome de exibição</label>
      <div className="account-profile-controls"><input id="tuudo-profile-name" name="profileName" autoComplete="name" maxLength={80} value={name} onChange={event => setDraft({profileName:auth.profileName,name:event.target.value})} placeholder="Como devemos chamar você?" required/><button className="button-primary" type="submit" disabled={saving || !name.trim()}>{saving ? "Salvando…" : <><Check size={17}/> Salvar nome</>}</button></div>
      {auth.session ? <small>Salvo na sua conta para aparecer em todos os seus dispositivos.</small> : <small>Salvo neste dispositivo enquanto você usa o modo demonstração.</small>}
      {message && <p className="account-profile-status" role="status">{message}</p>}
      {error && <p className="account-profile-error" role="alert">{error}</p>}
    </form>
  </section>;
}
