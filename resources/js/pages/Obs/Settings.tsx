import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import DashboardNav from '../DashboardNav';
import { formatIDR } from '../../lib/petcah';

type Overlay = {
    id: number;
    token: string;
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
    media_share_types: string[] | null;
};
type Tip = { id: number; donor_name: string; amount: number; status: string; created_at: string };

export default function Settings({ overlay, tips, overlay_url, tip_url }: { overlay: Overlay; tips: Tip[]; overlay_url: string; tip_url: string }) {
    const page = usePage<{ csrf_token?: string }>();
    const form = useForm({
        theme: overlay.theme,
        layout: overlay.layout,
        accent_color: overlay.accent_color,
        position: overlay.position,
        status_badge: overlay.status_badge ?? '',
        headline: overlay.headline ?? '',
        subtext: overlay.subtext ?? '',
        ticker_text: overlay.ticker_text ?? '',
        show_creator: overlay.show_creator,
        show_links: overlay.show_links,
        show_qr: overlay.show_qr,
        show_ticker: overlay.show_ticker,
        show_goal: overlay.show_goal,
        goal_title: overlay.goal_title ?? '',
        goal_current: String(overlay.goal_current),
        goal_target: String(overlay.goal_target),
        media_share_enabled: overlay.media_share_enabled,
        media_share_types: overlay.media_share_types ?? [],
    });
    const [testStatus, setTestStatus] = useState('');

    function submit(e: FormEvent) {
        e.preventDefault();
        form.put('/obs-overlay');
    }

    async function sendTestAlert() {
        setTestStatus('Mengirim alert uji…');
        const csrf = page.props.csrf_token;
        try {
            const response = await fetch('/obs-overlay/test-alert', {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}) },
                body: JSON.stringify({ donor_name: 'Sultan Penonton', amount: 50000, message: 'Halo! Ini alert uji untuk OBS.' }),
            });
            setTestStatus(response.ok ? 'Alert uji terkirim. Periksa layar OBS.' : 'Alert uji gagal dikirim.');
        } catch {
            setTestStatus('Koneksi gagal. Coba lagi.');
        }
    }

    const field = (key: 'headline' | 'subtext' | 'status_badge' | 'ticker_text' | 'goal_title' | 'goal_current' | 'goal_target', label: string) => (
        <label className="block text-xs font-semibold text-slate-700">
            {label}
            <input
                value={String(form.data[key] ?? '')}
                onChange={(e) => form.setData(key, e.target.value)}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
            />
        </label>
    );

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const tipUrl = tip_url;
    const qrPreviewUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&ecc=H&margin=0&data=${encodeURIComponent(tipUrl)}`;

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="OBS Stream Overlay - petcah." />
            <DashboardNav />
            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
                <section className="flex flex-wrap items-end justify-between gap-4">
                    <div><p className="text-xs font-bold uppercase tracking-widest text-[#C20E2F]">OBS Studio &amp; Live Tipping</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">OBS Stream Overlay &amp; Tipping</h1><p className="mt-1 max-w-2xl text-sm text-slate-600">Tampilkan QR Code tipping dan Media Share penonton di OBS. Media Share baru masuk ke overlay setelah pembayaran berhasil.</p></div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">QRIS Ready</span>
                </section>

                <section className="mt-6 rounded-xl border border-slate-200 border-l-4 border-l-[#ff0020] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-bold text-slate-900">Halaman Tipping Penonton (QRIS)</h2><p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600">Bagikan link ini ke penonton di live chat YouTube / Twitch / TikTok agar penonton bisa mengirim tip menggunakan GoPay, OVO, DANA, BCA, Mandiri, dan bank lainnya.</p></div><a href={tipUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">Buka Halaman Tipping ↗</a></div>
                    <div className="mt-3 flex gap-2"><input readOnly value={tipUrl} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs" /><button type="button" onClick={() => navigator.clipboard.writeText(tipUrl)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Copy Link</button></div>
                </section>

                <section className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
                    <div className="mb-3"><h2 className="text-base font-bold text-slate-900">OBS Browser Source URL</h2><p className="mt-1 text-xs text-slate-600">Paste private URL ini ke <strong>OBS Browser Source</strong> (recommended size: <code>1920 × 1080</code>). Background transparan dan notifikasi alert tip otomatis muncul.</p></div>
                    <div className="mt-3 flex flex-wrap gap-3">
                        <input
                            readOnly
                            value={`${origin}${overlay_url}`}
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800"
                        />
                        <button
                            type="button"
                            onClick={() => navigator.clipboard.writeText(`${origin}${overlay_url}`)}
                            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            Copy URL
                        </button>
                        <a
                            href={overlay_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-xl bg-[#C20E2F] px-4 py-2.5 text-xs font-bold text-white"
                        >
                            Open Live Overlay ↗
                        </a>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.post('/obs-overlay/regenerate-token')}
                        className="mt-3 text-xs font-semibold text-amber-700 hover:underline"
                    >
                        Regenerate URL
                    </button>
                </section>

                <form onSubmit={submit} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="text-base font-bold text-slate-900">Kustomisasi Tampilan Alert</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-slate-700">
                            Tema
                            <select value={form.data.theme} onChange={(e) => form.setData('theme', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                {['dark', 'light', 'glass', 'neon'].map((v) => (
                                    <option key={v} value={v}>{v}</option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                            Layout
                            <select value={form.data.layout} onChange={(e) => form.setData('layout', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                {['card', 'banner', 'ticker', 'compact'].map((v) => (
                                    <option key={v} value={v}>{v}</option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                            Posisi
                            <select value={form.data.position} onChange={(e) => form.setData('position', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                {['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'].map((v) => (
                                    <option key={v} value={v}>{v}</option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                            Warna Aksen
                            <input type="color" value={form.data.accent_color} onChange={(e) => form.setData('accent_color', e.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 p-1" />
                        </label>
                        {field('headline', 'Judul Alert')}
                        {field('subtext', 'Teks Pendukung')}
                        {field('status_badge', 'Label Status')}
                        {field('ticker_text', 'Teks Ticker')}
                        {field('goal_title', 'Judul Target Tip')}
                        {field('goal_current', 'Target Terkumpul')}
                        {field('goal_target', 'Nominal Target')}
                    </div>

                    <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-700">
                        {([
                            ['show_creator', 'Tampilkan nama kreator'],
                            ['show_links', 'Tampilkan tautan'],
                            ['show_qr', 'Tampilkan QR'],
                            ['show_ticker', 'Tampilkan ticker'],
                            ['show_goal', 'Tampilkan target tip'],
                        ] as const).map(([key, label]) => (
                            <label key={key} className="flex items-center gap-2">
                                <input type="checkbox" checked={form.data[key]} onChange={(e) => form.setData(key, e.target.checked)} />
                                {label}
                            </label>
                        ))}
                    </div>

                    <section className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <h3 className="text-sm font-bold text-slate-900">Media Share</h3>
                        <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-700">
                            <input type="checkbox" checked={form.data.media_share_enabled} onChange={(e) => form.setData('media_share_enabled', e.target.checked)} />
                            Aktifkan Media Share
                        </label>
                        <p className="mt-1 text-xs text-slate-500">Tampilkan media yang dikirim bersama tip setelah pembayaran berhasil.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {([['tebak_gambar', 'Tebak Gambar'], ['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['instagram', 'Instagram Reels'], ['voice_note', 'Voice Note']] as const).map(([value, label]) => (
                                <label key={value} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
                                    <input
                                        type="checkbox"
                                        disabled={!form.data.media_share_enabled}
                                        checked={form.data.media_share_types.includes(value)}
                                        onChange={(e) => form.setData('media_share_types', e.target.checked ? [...form.data.media_share_types, value] : form.data.media_share_types.filter((item) => item !== value))}
                                    />
                                    {label}
                                </label>
                            ))}
                        </div>
                    </section>

                    <button disabled={form.processing} className="mt-6 rounded-xl bg-[#C20E2F] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#a00b26]">
                        Simpan Pengaturan Overlay
                    </button>
                </form>

                <section className="mt-6 grid gap-6 lg:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div><h2 className="text-base font-bold text-slate-900">Live Preview</h2><p className="mt-1 text-xs text-slate-500">Simulasi transparan kanvas OBS 16:9.</p></div>
                            <button type="button" onClick={sendTestAlert} className="rounded-xl bg-[#C20E2F] px-4 py-2 text-xs font-bold text-white">Test Alert ke OBS</button>
                        </div>
                        <div className="relative mt-4 aspect-video overflow-hidden rounded-xl border border-slate-700 bg-[linear-gradient(45deg,#222630_25%,transparent_25%),linear-gradient(-45deg,#222630_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222630_75%),linear-gradient(-45deg,transparent_75%,#222630_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0]">
                            {form.data.show_qr && <div className={`absolute ${form.data.position === 'top-left' ? 'left-3 top-3' : form.data.position === 'top-right' ? 'right-3 top-3' : form.data.position === 'center' ? 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2' : form.data.position === 'bottom-right' ? 'bottom-3 right-3' : 'bottom-3 left-3'} rounded-xl p-2 text-center shadow-xl ${form.data.theme === 'light' ? 'bg-white text-slate-900' : form.data.theme === 'neon' ? 'bg-slate-950 text-white' : 'bg-slate-900/90 text-white'}`} style={{ border: `1px solid ${form.data.accent_color}` }}><img src={qrPreviewUrl} alt="Pratinjau QR halaman tipping" className="size-20 rounded bg-white p-1" /><p className="mt-1 text-[8px] font-bold uppercase">Scan QRIS untuk Tip</p></div>}
                            {form.data.show_goal && <div className="absolute bottom-3 left-1/2 w-1/2 -translate-x-1/2 rounded-lg border border-white/10 bg-black/70 p-2 text-center text-[9px] text-white"><p style={{ color: form.data.accent_color }}>{form.data.goal_title || 'Tip Goal'}</p><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (Number(form.data.goal_current) / Math.max(1, Number(form.data.goal_target))) * 100)}%`, backgroundColor: form.data.accent_color }} /></div></div>}
                        </div>
                        {testStatus && <p role="status" className="mt-3 text-xs font-semibold text-slate-600">{testStatus}</p>}
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Cara pasang di OBS Studio</h2>
                        <ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600">
                            <li>Pilih scene live stream di OBS.</li>
                            <li>Tambahkan <strong>Browser Source</strong> dari menu Sources.</li>
                            <li>Tempel URL browser source di atas.</li>
                            <li>Atur ukuran ke <code>1920 × 1080</code> dan aktifkan audio source jika ingin mendengar bunyi alert.</li>
                        </ol>
                    </div>
                </section>

                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="text-base font-bold text-slate-900">Riwayat Tip Overlay</h2>
                    <div className="mt-3 divide-y divide-slate-100">
                        {tips.length === 0 ? (
                            <p className="py-4 text-sm text-slate-500">Belum ada tip.</p>
                        ) : (
                            tips.map((tip) => (
                                <div key={tip.id} className="flex justify-between py-3 text-sm">
                                    <span>{tip.donor_name} · <span className="text-xs text-slate-500">{tip.status}</span></span>
                                    <span className="font-bold text-[#C20E2F]">{formatIDR(tip.amount)}</span>
                                </div>
                            ))
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}
