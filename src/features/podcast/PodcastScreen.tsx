import { useEffect, useState } from "react";
import { ExternalLink, Headphones, Radio, RefreshCw } from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./podcast.css";

type Episode = {
  id: string;
  episode_number: number;
  title: string;
  slug: string;
  description: string | null;
  audio_url: string;
  duration_seconds: number | null;
  duration_label: string | null;
  published_at: string;
  key_points: string[] | null;
  transcript: string | null;
};

function dateLabel(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";
  try { return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(timestamp)); }
  catch { return ""; }
}

export function PodcastScreen() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      queueMicrotask(() => {
        if (!active) return;
        setError("A conexão com os episódios não está configurada neste ambiente.");
        setLoading(false);
      });
      return;
    }
    void (async () => {
      try {
        const { data, error: queryError } = await supabase.from("podcast_episodes").select("id,episode_number,title,slug,description,audio_url,duration_seconds,duration_label,published_at,key_points,transcript").order("published_at", { ascending: false });
        if (!active) return;
        if (queryError) setError("Não foi possível carregar os episódios. Tente novamente.");
        else setEpisodes((data ?? []) as Episode[]);
      } catch {
        if (active) setError("Não foi possível carregar os episódios. Tente novamente.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [revision]);

  return <section className="podcast-screen" aria-labelledby="podcast-title">
    <header className="podcast-intro"><span className="podcast-mark"><Radio size={23}/></span><div><span className="eyebrow">PODCAST · MERCADOS E ECONOMIA</span><div className="podcast-title-row"><h2 id="podcast-title">Investimentos em Foco</h2><a className="capture podcast-page-link" href="https://muse.ai/s/investimentos-em-foco-podcast-qo72xcxf1axx0c/6rY2IyiVMz2tB9oxgFc5JzN9tsdhFLzXXtrCd0cgvlA" target="_blank" rel="noopener noreferrer">Ouvir na página<ExternalLink size={15}/></a></div><p>Uma leitura clara dos movimentos que importam para suas decisões.</p></div></header>
    {loading && <p className="podcast-feedback" role="status">Buscando episódios…</p>}
    {error && <div className="podcast-empty" role="alert"><p>{error}</p><button className="capture" type="button" onClick={() => { setError(""); setLoading(true); setRevision(value => value + 1); }}><RefreshCw size={16}/> Tentar novamente</button></div>}
    {!loading && !error && episodes.length === 0 && <div className="podcast-empty"><Headphones size={25}/><h3>Os episódios chegam em breve.</h3><p>Quando o próximo programa for publicado, ele aparecerá aqui automaticamente.</p></div>}
    {!loading && !error && episodes.length > 0 && <ol className="podcast-episodes">{episodes.map(episode => <li className="podcast-episode" key={episode.id}><article>
      <div className="podcast-episode-heading"><span className="podcast-number">EP. {String(episode.episode_number).padStart(2, "0")}</span><span className="podcast-meta">{dateLabel(episode.published_at)}{(episode.duration_label || episode.duration_seconds) && <><span aria-hidden="true"> · </span>{episode.duration_label || `${Math.floor((episode.duration_seconds || 0) / 60)}min`}</>}</span></div>
      <h3>{episode.title}</h3>{episode.description && <p className="podcast-description">{episode.description}</p>}
      {episode.key_points && episode.key_points.length > 0 && <ul className="podcast-points">{episode.key_points.map((point, index) => <li key={`${episode.id}-${index}`}>{point}</li>)}</ul>}
      <audio className="podcast-player" controls preload="none" src={episode.audio_url} aria-label={`Reproduzir episódio ${episode.episode_number}: ${episode.title}`}>Seu navegador não oferece suporte à reprodução de áudio.</audio>
      {episode.transcript?.trim() && <details className="podcast-transcript"><summary>Ler o episódio</summary><div className="podcast-transcript-text">{episode.transcript}</div></details>}
    </article></li>)}</ol>}
  </section>;
}
