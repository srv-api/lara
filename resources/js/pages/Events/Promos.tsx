import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import DashboardNav from '../DashboardNav';

type PromoCode = {
    id: number;
    campaign_name: string;
    code: string;
    discount_type: 'percent' | 'fixed';
    discount_value: string;
    attendee_name?: string | null;
    attendee_phone?: string | null;
    used_at?: string | null;
    created_at: string;
};

type Detector = {
    detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
};

const code39Patterns: Record<string, string> = {
    '0': '111221211', '1': '211211112', '2': '112211112', '3': '212211111', '4': '111221112',
    '5': '211221111', '6': '112221111', '7': '111211212', '8': '211211211', '9': '112211211',
    A: '211112112', B: '112112112', C: '212112111', D: '111122112', E: '211122111', F: '112122111',
    G: '111112212', H: '211112211', I: '112112211', J: '111122211', K: '211111122', L: '112111122',
    M: '212111121', N: '111121122', O: '211121121', P: '112121121', Q: '111111222', R: '211111221',
    S: '112111221', T: '111121221', U: '221111112', V: '122111112', W: '222111111', X: '121121112',
    Y: '221121111', Z: '122121111', '-': '121111212', '.': '221111211', ' ': '122111211',
    '$': '121212111', '/': '121211121', '+': '121112121', '%': '111212121', '*': '121121211',
};

function Code39Barcode({ value }: { value: string }) {
    const bars: Array<{ x: number; width: number }> = [];
    let cursor = 8;
    for (const character of `*${value.toUpperCase()}*`) {
        const pattern = code39Patterns[character];
        if (!pattern) continue;
        [...pattern].forEach((width, index) => {
            const size = Number(width) * 2;
            if (index % 2 === 0) bars.push({ x: cursor, width: size });
            cursor += size;
        });
        cursor += 2;
    }
    return (
        <svg role="img" aria-label={`Barcode promo ${value}`} viewBox={`0 0 ${cursor + 6} 54`} className="mt-2 h-12 max-w-full" preserveAspectRatio="xMinYMid meet">
            {bars.map((bar, index) => <rect key={index} x={bar.x} y="2" width={bar.width} height="48" fill="#0f172a" />)}
        </svg>
    );
}

declare global {
    interface Window {
        BarcodeDetector?: new (options?: { formats: string[] }) => Detector;
    }
}

function PromoScanner({ onScan }: { onScan: (value: string) => void }) {
    const video = useRef<HTMLVideoElement>(null);
    const [message, setMessage] = useState('');

    useEffect(() => {
        let active = true;
        let stream: MediaStream | undefined;
        let timer = 0;
        const start = async () => {
            if (!window.BarcodeDetector) {
                setMessage('Browser ini belum mendukung pemindai kamera. Gunakan input kode di bawah.');
                return;
            }
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (!active || !video.current) return;
                video.current.srcObject = stream;
                await video.current.play();
                const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
                const scan = async () => {
                    if (!active || !video.current) return;
                    try {
                        const results = await detector.detect(video.current);
                        const value = results[0]?.rawValue;
                        if (value) {
                            onScan(value);
                            return;
                        }
                    } catch {
                        setMessage('Arahkan barcode ke kamera.');
                    }
                    timer = window.setTimeout(scan, 250);
                };
                scan();
            } catch {
                setMessage('Kamera tidak dapat dibuka. Masukkan kode promo secara manual.');
            }
        };
        start();
        return () => {
            active = false;
            window.clearTimeout(timer);
            stream?.getTracks().forEach((track) => track.stop());
        };
    }, [onScan]);

    return (
        <div className="mt-4 grid gap-3 md:grid-cols-[220px_1fr]">
            <video ref={video} muted playsInline className="aspect-video w-full rounded-xl bg-slate-900 object-cover" />
            <p className="self-center text-sm text-slate-600">{message || 'Izinkan akses kamera, lalu arahkan barcode atau QR ke kamera.'}</p>
        </div>
    );
}

export default function Promos({ event, codes }: { event: { slug: string; title: string }; codes: PromoCode[] }) {
    const page = usePage<{ status?: string; error?: string }>();
    const [scannedCode, setScannedCode] = useState('');
    const form = useForm({ campaign_name: '', discount_type: 'percent', discount_value: 10, quantity: 1 });

    const openScanned = useCallback((value: string) => {
        const raw = value.trim().replace(/^\*|\*$/g, '');
        let code = raw;
        try {
            const url = new URL(raw);
            const match = url.pathname.match(/\/promo\/([^/]+)/);
            if (match) code = decodeURIComponent(match[1]);
        } catch {
            // Scanner devices may enter the code directly.
        }
        router.visit(`/promo/${encodeURIComponent(code)}`);
    }, []);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`Promo ${event.title} - petcah.`} />
            <DashboardNav />
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                <Link href={`/events/${event.slug}/attendees`} className="text-xs font-bold text-[#C20E2F] hover:underline">← Daftar Peserta</Link>
                <h1 className="mt-2 text-3xl font-extrabold">Kode Promo Sekali Pakai</h1>
                <p className="mt-2 text-sm text-slate-600">{event.title} · Atur diskon, buat kode unik, lalu scan saat peserta mengklaim promo.</p>

                {(page.props.status || page.props.error) && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{page.props.status || page.props.error}</div>}

                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <h2 className="text-lg font-bold">Buat batch kode</h2>
                    <form onSubmit={(e) => { e.preventDefault(); form.post(`/events/${event.slug}/promos`); }} className="mt-4 grid gap-4 sm:grid-cols-2">
                        <label className="text-sm font-semibold">Nama promo
                            <input value={form.data.campaign_name} onChange={(e) => form.setData('campaign_name', e.target.value)} required maxLength={100} placeholder="Contoh: Early Bird" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" />
                            {form.errors.campaign_name && <span className="mt-1 block text-xs text-rose-600">{form.errors.campaign_name}</span>}
                        </label>
                        <label className="text-sm font-semibold">Jenis diskon
                            <select value={form.data.discount_type} onChange={(e) => form.setData('discount_type', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal">
                                <option value="percent">Persentase (%)</option><option value="fixed">Nominal (Rp)</option>
                            </select>
                        </label>
                        <label className="text-sm font-semibold">Besar diskon
                            <input type="number" min="0.01" max={form.data.discount_type === 'percent' ? 100 : 1000000000} step="0.01" value={form.data.discount_value} onChange={(e) => form.setData('discount_value', Number(e.target.value))} required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" />
                            {form.errors.discount_value && <span className="mt-1 block text-xs text-rose-600">{form.errors.discount_value}</span>}
                        </label>
                        <label className="text-sm font-semibold">Jumlah kode
                            <input type="number" min="1" max="100" value={form.data.quantity} onChange={(e) => form.setData('quantity', Number(e.target.value))} required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" />
                            {form.errors.quantity && <span className="mt-1 block text-xs text-rose-600">{form.errors.quantity}</span>}
                        </label>
                        <button disabled={form.processing} className="rounded-xl bg-[#C20E2F] px-5 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{form.processing ? 'Membuat kode…' : 'Buat kode promo'}</button>
                    </form>
                </section>

                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <h2 className="text-lg font-bold">Scan barcode peserta</h2>
                    <PromoScanner onScan={openScanned} />
                    <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (scannedCode.trim()) openScanned(scannedCode); }}>
                        <input value={scannedCode} onChange={(e) => setScannedCode(e.target.value)} placeholder="Masukkan kode atau tempel URL promo" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5" />
                        <button className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">Buka</button>
                    </form>
                </section>

                <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold">Kode dan klaim</h2><p className="mt-1 text-xs text-slate-500">Simpan atau cetak barcode Code 39 di setiap kode. Penyelenggara dapat memindainya dari kamera pada halaman ini.</p></div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Promo / Kode</th><th className="px-5 py-3">Diskon</th><th className="px-5 py-3">Peserta</th><th className="px-5 py-3">Status</th></tr></thead>
                            <tbody className="divide-y divide-slate-100">
                                {codes.map((promo) => <tr key={promo.id}>
                                    <td className="px-5 py-3"><p className="font-bold">{promo.campaign_name}</p><a className="font-mono text-xs text-[#C20E2F] underline" href={`/promo/${promo.code}`}>{promo.code}</a><button type="button" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/promo/${promo.code}`)} className="ml-2 text-xs text-slate-500 hover:text-slate-900">Salin tautan</button><Code39Barcode value={promo.code} /></td>
                                    <td className="px-5 py-3 font-semibold">{promo.discount_type === 'percent' ? `${promo.discount_value}%` : `Rp ${Number(promo.discount_value).toLocaleString('id-ID')}`}</td>
                                    <td className="px-5 py-3">{promo.attendee_name ? <><p className="font-semibold">{promo.attendee_name}</p><p className="text-xs text-slate-500">{promo.attendee_phone}</p></> : <span className="text-slate-400">—</span>}</td>
                                    <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${promo.used_at ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700'}`}>{promo.used_at ? 'Sudah dipakai' : 'Tersedia'}</span></td>
                                </tr>)}
                                {codes.length === 0 && <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">Belum ada kode promo. Buat batch pertama di atas.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}
