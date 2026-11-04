import { useEffect, useState } from 'react';
import { ArrowUpRight, Newspaper } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import type { Json } from '../../lib/database.types';

type Delivery = { week_start: string; content: string; source_links: Json };

function cleanContent(value: string) {
  return value.replace(/<a\s+href="([^"]+)"[^>]*>(.*?)<\/a>/gi, '$2').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

export function InvestmentNewsCard() {
  const userId = useAuth().session?.user.id;
  const [result, setResult] = useState<{ userId: string; delivery: Delivery | null } | null>(null);
  useEffect(() => {
    let active = true;
    if (!userId || !supabase) return () => { active = false; };
    void supabase.from('telegram_news_deliveries').select('week_start,content,source_links').eq('user_id', userId).eq('status', 'sent').order('sent_at', { ascending: false }).limit(1).maybeSingle().then(({ data }) => {
      if (active) setResult({ userId, delivery: data as Delivery | null });
    });
    return () => { active = false; };
  }, [userId]);
  const delivery = result && result.userId === userId ? result.delivery : null;
  if (!userId || result?.userId !== userId || !delivery) return null;
  const text = cleanContent(delivery.content);
  const links = Array.isArray(delivery.source_links) ? delivery.source_links.filter((value): value is string => typeof value === 'string' && /^https:\/\//.test(value)).slice(0, 5) : [];
  const week = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(new Date(`${delivery.week_start}T12:00:00`));
  return <section className="investment-news-card panel" aria-labelledby="investment-news-title"><div className="investment-news-icon"><Newspaper size={20}/></div><div className="investment-news-body"><span className="eyebrow">PANORAMA DE INVESTIMENTOS · {week}</span><h2 id="investment-news-title">Notícias para acompanhar</h2>{text && <p>{text.slice(0, 460)}{text.length > 460 ? '…' : ''}</p>}{links.length > 0 && <ul>{links.map((url, index) => <li key={`${url}-${index}`}><a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace(/^www\./, '')} <ArrowUpRight size={14}/></a></li>)}</ul>}<Link className="investment-news-more" to="/telegram">Abrir panorama completo <ArrowUpRight size={15}/></Link></div></section>;
}
