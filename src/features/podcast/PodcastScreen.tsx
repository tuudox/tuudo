import { useEffect, useRef, useState } from "react";
import { ExternalLink, Headphones, Radio, RefreshCw } from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./podcast.css";

type Episode = {
  id: string;
  episode_number: number;
  title: string;
  description: string | null;
  audio_url: string;
  duration_seconds: number | null;
  duration_label: string | null;
  published_at: string;
  key_points: unknown;
  transcript: string | null;
};

function dateLabel(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";
  try { return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(timestamp)); }
  catch { return ""; }
}

function durationLabel(episode: Episode) {
  if (episode.duration_label?.trim()) {
    const label = episode.duration_label.trim();
    const parts = label.match(/^(\d+)\s*(?:min|m)\s*(?:(\d+)\s*s)?$/i);
    if (parts) return `${Number(parts[1])} min${parts[2] ? ` ${Number(parts[2])} s` : ""}`;
    return label;
  }
  if (!Number.isFinite(episode.duration_seconds) || !episode.duration_seconds || episode.duration_seconds < 0) return "";
  const seconds = Math.floor(episode.duration_seconds);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function PodcastScreen() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [audioErrors, setAudioErrors] = useState<Record<string, boolean>>({});
  const activeAudio = useRef<HTMLAudioElement | null>(null);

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
        const { data, error: queryError } = await supabase.from("podcast_episodes").select("id,episode_number,title,description,audio_url,duration_seconds,duration_label,published_at,key_points,transcript").lte("published_at", new Date().toISOString()).order("episode_number", { ascending: false }).limit(20);
        if (!active) return;
        if (queryError) { console.error("Falha ao carregar episódios do podcast:", queryError); setError("Não foi possível carregar os episódios. Tente novamente."); }
        else setEpisodes((data ?? []) as Episode[]);
      } catch (reason) {
        if (active) { console.error("Falha ao carregar episódios do podcast:", reason); setError("Não foi possível carregar os episódios. Tente novamente."); }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [revision]);

  return <section className="podcast-screen" aria-labelledby="podcast-title">
    <header className="podcast-intro"><span className="podcast-mark"><Radio size={23}/></span><div><span className="eyebrow">PODCAST · MERCADOS E ECONOMIA</span><div className="podcast-title-row"><h2 id="podcast-title">Investimentos em Foco</h2><a className="capture podcast-page-link" href="https://muse.ai/s/investimentos-em-foco-podcast-qo72xcxf1axx0c/6rY2IyiVMz2tB9oxgFc5JzN9tsdhFLzXXtrCd0cgvlA" target="_blank" rel="noopener noreferrer" aria-label="Abrir a página do podcast no Muse em uma nova aba">Ouvir na página do Muse<ExternalLink size={15}/></a></div><p>Uma leitura clara dos movimentos que importam para suas decisões.</p></div></header>
    {loading && <p className="podcast-feedback" role="status">Buscando episódios…</p>}
    {error && <div className="podcast-empty" role="alert"><p>{error}</p><button className="capture" type="button" onClick={() => { setError(""); setLoading(true); setRevision(value => value + 1); }}><RefreshCw size={16}/> Tentar novamente</button></div>}
    {!loading && !error && episodes.length === 0 && <div className="podcast-empty"><Headphones size={25}/><h3>Os episódios chegam em breve.</h3><p>Quando o próximo programa for publicado, ele aparecerá aqui automaticamente.</p></div>}
    {!loading && !error && episodes.length > 0 && <ol className="podcast-episodes">{episodes.map(episode => { const points=Array.isArray(episode.key_points)?episode.key_points.filter((point):point is string=>typeof point==="string"&&Boolean(point.trim())):[];const published=dateLabel(episode.published_at);const duration=durationLabel(episode);return <li className="podcast-episode" key={episode.id}><article>
      <div className="podcast-episode-heading"><span className="podcast-number">EP. {String(episode.episode_number).padStart(2, "0")}</span><span className="podcast-meta">{published}{published&&duration&&<span aria-hidden="true"> · </span>}{duration}</span></div>
      <h3>{episode.title}</h3>{episode.description && <p className="podcast-description">{episode.description}</p>}
      {points.length > 0 && <ul className="podcast-points">{points.map((point, index) => <li key={`${episode.id}-${index}`}>{point}</li>)}</ul>}
      {episode.audio_url?.trim()&&<>{audioErrors[episode.id]&&<p className="podcast-audio-error" role="alert">Não foi possível reproduzir este áudio. <a href={episode.audio_url} download>Baixar o áudio</a></p>}<audio className="podcast-player" controls preload="metadata" src={episode.audio_url} aria-label={`Reproduzir episódio ${episode.episode_number}: ${episode.title}`} onPlay={event=>{if(activeAudio.current&&activeAudio.current!==event.currentTarget)activeAudio.current.pause();activeAudio.current=event.currentTarget;}} onError={()=>setAudioErrors(current=>({...current,[episode.id]:true}))}>Seu navegador não oferece suporte à reprodução de áudio.</audio></>}
      {episode.transcript?.trim() && <details className="podcast-transcript"><summary>Ler o episódio</summary><div className="podcast-transcript-text">{episode.transcript}</div></details>}
    </article></li>;})}</ol>}
  </section>;
}
