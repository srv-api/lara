import { Head } from '@inertiajs/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

type Overlay = {
    theme: string;
    layout: string;
    accent_color: string;
    position: string;
    status_badge: string | null;
    headline: string | null;
    subtext: string | null;
    ticker_text: string | null;
    show_creator: boolean;
    show_links: boolean;
    show_qr: boolean;
    show_ticker: boolean;
    show_goal: boolean;
    goal_title: string | null;
    goal_current: number;
    goal_target: number;
    media_share_enabled: boolean;
    media_share_types: string[];
};
type Creator = { name: string; bio: string | null; profile_url: string; tip_url: string; short_url: string };
type OverlayLink = { id: number; title: string; url: string; slug: string };
type Alert = {
    id: string;
    donor_name: string;
    amount: number;
    formatted_amount?: string;
    message: string | null;
    media_type: string | null;
    media_url: string | null;
    media_start_seconds?: number | null;
    media_duration_seconds?: number | null;
    is_priority: boolean;
} | null;
type OverlayData = { overlay: Overlay; creator: Creator; links: OverlayLink[]; alert: Alert };

function mediaEmbed(alert: NonNullable<Alert>): string | null {
    if (!alert.media_url || !alert.media_type) return null;
    try {
        const url = new URL(alert.media_url, window.location.origin);
        if (alert.media_type === 'youtube') {
            const id = url.hostname.endsWith('youtu.be')
                ? url.pathname.split('/').filter(Boolean)[0]
                : url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1] ?? url.searchParams.get('v');
            if (id && /^[\w-]{11}$/.test(id)) {
                const start = Math.max(0, alert.media_start_seconds ?? 0);
                const end = start + Math.min(300, Math.max(1, alert.media_duration_seconds ?? 30));
                return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&start=${start}&end=${end}`;
            }
        }
        if (alert.media_type === 'tiktok') {
            const id = url.pathname.match(/\/video\/(\d{10,})/)?.[1];
            if (id) return `https://www.tiktok.com/embed/v2/${id}`;
        }
        if (alert.media_type === 'instagram' && /\/(?:reel|reels)\//.test(url.pathname)) {
            return `https://www.instagram.com${url.pathname.replace(/\/$/, '')}/embed`;
        }
    } catch {
        return null;
    }
    return null;
}

function playChime() {
    try {
        const AudioContext = window.AudioContext;
        const context = new AudioContext();
        const now = context.currentTime;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(587.33, now);
        oscillator.frequency.exponentialRampToValueAtTime(880, now + 0.15);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now);
        oscillator.stop(now + 0.9);
        oscillator.onended = () => void context.close();
    } catch {
        // Browser audio can be unavailable until OBS has started the source.
    }
}

export default function Render({ overlay: initialOverlay, creator: initialCreator, links: initialLinks }: { overlay: Overlay; creator: Creator; links: OverlayLink[] }) {
    const [data, setData] = useState<OverlayData>({ overlay: initialOverlay, creator: initialCreator, links: initialLinks, alert: null });
    const shownIds = useRef(new Set<string>());
    const apiPath = typeof window === 'undefined' ? '' : window.location.pathname;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&ecc=H&margin=0&data=${encodeURIComponent(data.creator.tip_url)}`;
    const { overlay, creator, links, alert } = data;
    const positionClass = {
        'top-left': 'items-start justify-start',
        'top-right': 'items-start justify-end',
        'bottom-left': 'items-end justify-start',
        'bottom-right': 'items-end justify-end',
        center: 'items-center justify-center',
    }[overlay.position] ?? 'items-end justify-start';
    const themeClass = {
        light: 'bg-white text-slate-900 border-slate-200',
        glass: 'bg-slate-900/80 text-white border-white/20 backdrop-blur-xl',
        neon: 'bg-slate-950 text-white',
        dark: 'bg-slate-900/95 text-white border-white/10',
    }[overlay.theme] ?? 'bg-slate-900/95 text-white border-white/10';
    const mediaEnabled = !!alert?.media_type && overlay.media_share_enabled && overlay.media_share_types.includes(alert.media_type);
    const duration = mediaEnabled && ['youtube', 'tiktok'].includes(alert?.media_type ?? '')
        ? (Math.min(300, Math.max(1, alert?.media_duration_seconds ?? 30)) + 2) * 1000
        : mediaEnabled ? 20_000 : 7_000;

    useEffect(() => {
        let active = true;
        async function poll() {
            try {
                const response = await fetch(`${apiPath}/data`, { cache: 'no-store', headers: { Accept: 'application/json' } });
                if (!response.ok) return;
                const payload = await response.json() as OverlayData;
                if (!active) return;
                setData((current) => ({
                    ...payload,
                    alert: payload.alert && !shownIds.current.has(payload.alert.id) ? payload.alert : current.alert,
                }));
            } catch {
                // Keep the current overlay state and retry on the next poll.
            }
        }
        void poll();
        const interval = window.setInterval(poll, 3000);
        return () => { active = false; window.clearInterval(interval); };
    }, [apiPath]);

    useEffect(() => {
        const previousHtml = document.documentElement.style.backgroundColor;
        const previousBody = document.body.style.backgroundColor;
        document.documentElement.style.backgroundColor = 'transparent';
        document.body.style.backgroundColor = 'transparent';
        return () => {
            document.documentElement.style.backgroundColor = previousHtml;
            document.body.style.backgroundColor = previousBody;
        };
    }, []);

    useEffect(() => {
        if (!alert || shownIds.current.has(alert.id)) return;
        shownIds.current.add(alert.id);
        playChime();
        const timeout = window.setTimeout(() => {
            void fetch(`${apiPath}/mark-shown/${encodeURIComponent(alert.id)}`, { method: 'POST', headers: { Accept: 'application/json' } }).catch(() => undefined);
            setData((current) => ({ ...current, alert: null }));
        }, duration);
        return () => window.clearTimeout(timeout);
    }, [alert, apiPath, duration]);

    return (
        <main className={`relative flex min-h-screen w-full p-10 ${positionClass}`} style={{ '--accent': overlay.accent_color } as CSSProperties}>
            <Head title="Petcah Stream Overlay" />
            {(overlay.show_qr || overlay.show_creator || (overlay.show_links && links.length > 0) || (overlay.show_ticker && overlay.ticker_text)) && (
                <section className={`flex max-w-[360px] flex-col items-center rounded-2xl border p-3 shadow-2xl ${themeClass} ${overlay.layout === 'banner' ? 'w-full max-w-xl flex-row gap-4' : ''} ${overlay.layout === 'compact' ? 'max-w-[180px] p-2' : ''} ${overlay.theme === 'neon' ? 'shadow-[0_0_30px_var(--accent)]' : ''}`} style={{ borderColor: overlay.accent_color }}>
                    {overlay.show_qr && <a href={creator.tip_url} target="_blank" rel="noreferrer" className="rounded-xl bg-white p-2 shadow"><img src={qrUrl} alt="QR code halaman tipping" className={overlay.layout === 'compact' ? 'size-28' : 'size-40'} /><span className="block pt-1 text-center text-[10px] font-bold text-slate-900">Scan QRIS untuk Tip</span></a>}
                    <div className={`${overlay.layout === 'banner' ? 'flex-1' : 'w-full'}`}>
                        {overlay.show_creator && <div className="mt-2 text-center"><p className="font-bold">{creator.name}</p>{creator.bio && <p className="mt-1 text-xs opacity-70">{creator.bio}</p>}</div>}
                        {overlay.show_links && links.length > 0 && <div className="mt-3 flex w-full flex-col gap-2">{links.slice(0, 4).map((link) => <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold">{link.title}<span>↗</span></a>)}</div>}
                        {overlay.show_ticker && overlay.ticker_text && <p className="mt-3 w-full overflow-hidden whitespace-nowrap border-t border-white/10 pt-2 text-xs opacity-80">{overlay.ticker_text}</p>}
                    </div>
                </section>
            )}

            {overlay.show_goal && (
                <section className={`absolute ${overlay.position.startsWith('top') ? 'top-10' : 'bottom-10'} left-1/2 w-[min(420px,80vw)] -translate-x-1/2 rounded-xl border border-white/10 bg-black/75 p-3 text-white shadow-xl ${overlay.position === 'center' ? 'bottom-10' : ''}`}>
                    <div className="mb-2 flex justify-between gap-3 text-xs font-bold"><span>{overlay.goal_title || 'Tip Goal'}</span><span>{Math.min(100, Math.round((overlay.goal_current / Math.max(1, overlay.goal_target)) * 100))}%</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (overlay.goal_current / Math.max(1, overlay.goal_target)) * 100)}%`, backgroundColor: overlay.accent_color }} /></div>
                    <p className="mt-1 text-right text-[10px] text-white/70">Rp {overlay.goal_current.toLocaleString('id-ID')} / Rp {overlay.goal_target.toLocaleString('id-ID')}</p>
                </section>
            )}

            {alert && (
                <section className="absolute left-1/2 top-10 z-50 w-[min(480px,90vw)] -translate-x-1/2 rounded-2xl border bg-slate-950/95 p-5 text-white shadow-2xl backdrop-blur-xl" style={{ borderColor: `${overlay.accent_color}88` }}>
                    <div className="flex items-center justify-between gap-3"><span className={`text-[11px] font-bold uppercase tracking-widest ${alert.is_priority ? 'text-amber-300' : 'text-slate-400'}`}>{alert.is_priority ? 'Prioritas Bos' : overlay.status_badge || 'Tip Baru'}</span><span className="text-lg font-extrabold" style={{ color: overlay.accent_color }}>{alert.formatted_amount || `Rp ${alert.amount.toLocaleString('id-ID')}`}</span></div>
                    <h1 className="mt-3 text-xl font-bold">{overlay.headline || alert.donor_name || 'Anonymous'}</h1>
                    {overlay.show_creator && <p className="mt-1 text-xs text-white/60">untuk {creator.name}</p>}
                    {alert.message && <p className="mt-3 border-t border-white/10 pt-3 text-sm leading-6 text-white/80">{alert.message}</p>}
                    {overlay.subtext && <p className="mt-2 text-xs text-white/60">{overlay.subtext}</p>}
                    {mediaEnabled && alert.media_url && alert.media_type === 'tebak_gambar' && <div className="mx-auto mt-3 grid aspect-square w-full max-w-[300px] grid-cols-3 gap-1 rounded-xl bg-slate-950 p-1">{[4, 0, 8, 2, 6, 1, 7, 3, 5].map((source, index) => <div key={index} className="rounded-sm border border-white/20 bg-cover" style={{ backgroundImage: `url("${alert.media_url}")`, backgroundSize: '300% 300%', backgroundPosition: `${(source % 3) * 50}% ${Math.floor(source / 3) * 50}%` }} />)}</div>}
                    {mediaEnabled && alert.media_url && alert.media_type === 'voice_note' && <audio src={alert.media_url} autoPlay controls className="mt-3 w-full" />}
                    {mediaEnabled && mediaEmbed(alert) && <iframe src={mediaEmbed(alert) ?? undefined} title="Media Share" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="mt-3 h-64 w-full rounded-xl border-0 bg-black" />}
                </section>
            )}
        </main>
    );
}
