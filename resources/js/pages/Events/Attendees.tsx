import { Head, Link, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import DashboardNav from '../DashboardNav';
import { formatDateTime, formatIDR } from '../../lib/petcah';

type Registration = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    zone_name?: string | null;
    quantity: number;
    seat_numbers?: string | null;
    bib_numbers?: string | null;
    jersey_size?: string | null;
    total_amount: string | number;
    ticket_code: string;
    ticket_codes?: string | null;
    payment_status: string;
    status: string;
    checked_in_at?: string | null;
    created_at: string;
};

type BarcodeDetectorLike = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
declare global {
    interface Window { BarcodeDetector?: new (options?: { formats: string[] }) => BarcodeDetectorLike }
}

export default function Attendees({
    event,
    registrations,
    selected_status = 'all',
    stats,
    can_export,
    can_view_contacts,
    can_view_financials,
    has_bib = false,
}: {
    event: { slug: string; title: string; bib_enabled?: boolean };
    registrations: Registration[];
    selected_status?: string;
    stats: { confirmed_count: number; pending_count: number; checked_in_count: number; confirmed_revenue: number };
    can_export: boolean;
    can_view_contacts: boolean;
    can_view_financials: boolean;
    has_bib?: boolean;
}) {
    const [lookup, setLookup] = useState('');
    const [scanEnabled, setScanEnabled] = useState(false);
    const [scanMessage, setScanMessage] = useState('');
    const video = useRef<HTMLVideoElement>(null);
    function parseTicketCodes(raw: string | null | undefined, fallback: string): string[] {
        if (!raw) return [fallback];
        try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) && parsed.length > 0
                ? parsed.filter((c): c is string => typeof c === 'string')
                : [fallback];
        } catch {
            return [fallback];
        }
    }

    const match = registrations.find((row) =>
        parseTicketCodes(row.ticket_codes, row.ticket_code).some(
            (code) => code.toLowerCase() === lookup.trim().toLowerCase(),
        ),
    );
    const acceptScan = useCallback((value: string) => {
        setLookup(value.trim());
        setScanEnabled(false);
    }, []);

    useEffect(() => {
        if (!scanEnabled) return;
        let active = true;
        let stream: MediaStream | undefined;
        let timer = 0;
        const start = async () => {
            if (!window.BarcodeDetector) {
                setScanMessage('Browser ini belum mendukung scan kamera. Masukkan kode tiket secara manual.');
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
                        const result = (await detector.detect(video.current))[0]?.rawValue;
                        if (result) { acceptScan(result); return; }
                    } catch { setScanMessage('Arahkan barcode tiket ke kamera.'); }
                    timer = window.setTimeout(scan, 250);
                };
                scan();
            } catch { setScanMessage('Kamera tidak dapat dibuka. Masukkan kode tiket secara manual.'); }
        };
        start();
        return () => { active = false; window.clearTimeout(timer); stream?.getTracks().forEach((track) => track.stop()); };
    }, [scanEnabled, acceptScan]);

    function parseSeats(raw?: string | null): string {
        if (!raw) return '-';
        try {
            const list = JSON.parse(raw);
            return Array.isArray(list) && list.length > 0 ? list.join(', ') : '-';
        } catch {
            return raw;
        }
    }

    function parseBibs(raw?: string | null): string {
        if (!raw) return '';
        try {
            const list = JSON.parse(raw);
            return Array.isArray(list) ? list.join(', ') : '';
        } catch {
            return raw;
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`Peserta ${event.title} - petcah.`} />
            <DashboardNav />

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link href="/events/my-events" className="text-xs font-bold text-[#C20E2F] hover:underline">
                            ← Kembali ke My Events
                        </Link>
                        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{event.title}</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Manajemen peserta, validasi check-in, dan ekspor CSV.
                        </p>
                    </div>
                    {can_export && (
                        <a
                            href={`/events/${event.slug}/attendees?export=csv`}
                            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                        >
                            Export Peserta (.csv)
                        </a>
                    )}
                    {can_export && has_bib && (
                        <a
                            href={`/events/${event.slug}/attendees?export=bib`}
                            className="rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-sky-700"
                        >
                            Export Nomor BIB (.csv)
                        </a>
                    )}
                    <Link
                        href={`/events/${event.slug}/check-in`}
                        className="rounded-xl bg-[#C20E2F] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-800"
                    >
                        Buka Mesin Check-in
                    </Link>
                    {can_view_financials && (
                        <Link
                            href={`/events/${event.slug}/promos`}
                            className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-bold text-[#C20E2F] hover:bg-rose-50"
                        >
                            Kode Promo
                        </Link>
                    )}
                </div>

                <section className="mt-6 grid gap-4 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Terkonfirmasi</p>
                        <p className="mt-2 text-2xl font-extrabold text-emerald-700">{stats.confirmed_count}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Menunggu Bayar</p>
                        <p className="mt-2 text-2xl font-extrabold text-amber-600">{stats.pending_count}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Sudah Check-in</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.checked_in_count}</p>
                    </div>
                    {can_view_financials && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase text-slate-500">Total Pendapatan</p>
                            <p className="mt-2 text-2xl font-extrabold text-[#C20E2F]">
                                {formatIDR(stats.confirmed_revenue)}
                            </p>
                        </div>
                    )}
                </section>

                <section className="mt-6 rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
                    <h2 className="font-bold">Check-in cepat</h2>
                    <p className="mt-1 text-sm text-slate-600">Scan barcode atau masukkan kode tiket peserta.</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Masukkan kode tiket" className="min-w-[240px] flex-1 rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm" />
                        <button type="button" onClick={() => { setScanMessage(''); setScanEnabled((value) => !value); }} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold">{scanEnabled ? 'Tutup kamera' : 'Scan barcode'}</button>
                    </div>
                    {scanEnabled && <div className="mt-3 grid gap-3 sm:grid-cols-[280px_1fr]"><video ref={video} muted playsInline className="aspect-video w-full rounded-xl bg-slate-900 object-cover" /><p className="self-center text-sm text-slate-600">{scanMessage || 'Izinkan akses kamera, lalu arahkan barcode tiket ke kamera.'}</p></div>}
                    {lookup.trim() && (match ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4"><div><p className="font-semibold">{match.name}</p><p className="font-mono text-xs text-slate-500">{match.ticket_code} · {match.status}</p>{parseBibs(match.bib_numbers) && <p className="mt-1 text-xs font-bold text-sky-700">BIB: {parseBibs(match.bib_numbers)}</p>}</div>{match.checked_in_at ? <span className="text-sm font-semibold text-emerald-700">Sudah check-in · {formatDateTime(match.checked_in_at)}</span> : <button type="button" onClick={() => router.post(`/events/${event.slug}/attendees/${match.id}/check-in`)} className="rounded-lg bg-[#C20E2F] px-4 py-2 text-sm font-bold text-white">Konfirmasi check-in</button>}</div> : <p className="mt-3 text-sm text-amber-700">Kode tiket tidak ditemukan pada daftar peserta ini.</p>)}
                </section>

                <div className="mt-6 flex gap-2">
                    {['all', 'confirmed', 'pending'].map((st) => (
                        <Link
                            key={st}
                            href={`/events/${event.slug}/attendees?status=${st}`}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                                (selected_status || 'all') === st
                                    ? 'bg-[#C20E2F] text-white'
                                    : 'border border-slate-200 bg-white text-slate-600'
                            }`}
                        >
                            {st}
                        </Link>
                    ))}
                </div>

                <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-5 py-3">Peserta</th>
                                    <th className="px-5 py-3">Zona & Kursi</th>
                                    <th className="px-5 py-3">Kode Tiket</th>
                                    {can_view_financials && <th className="px-5 py-3">Total</th>}
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Check-in</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {registrations.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={can_view_financials ? 6 : 5}
                                            className="px-5 py-8 text-center text-slate-500"
                                        >
                                            Belum ada peserta terdaftar.
                                        </td>
                                    </tr>
                                ) : (
                                    registrations.map((r) => (
                                        <tr key={r.id}>
                                            <td className="px-5 py-3">
                                                <p className="font-bold text-slate-900">{r.name}</p>
                                                {can_view_contacts && (
                                                    <p className="text-xs text-slate-500">
                                                        {r.email}
                                                        {r.phone ? ` · ${r.phone}` : ''}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-xs">
                                                <p className="font-semibold">
                                                    {r.zone_name || 'Reguler'} ({r.quantity}x)
                                                </p>
                                                <p className="text-slate-500">Kursi: {parseSeats(r.seat_numbers)}</p>
                                                {parseBibs(r.bib_numbers) && (
                                                    <p className="mt-1 font-bold text-sky-700">
                                                        BIB: {parseBibs(r.bib_numbers)}
                                                    </p>
                                                )}
                                                {r.jersey_size && <p className="mt-1 font-semibold text-slate-700">Jersey: {r.jersey_size}</p>}
                                            </td>
                                            <td className="px-5 py-3 font-mono text-xs font-bold">
                                                {parseTicketCodes(r.ticket_codes, r.ticket_code).join(', ')}
                                            </td>
                                            {can_view_financials && (
                                                <td className="px-5 py-3 font-bold text-[#C20E2F]">
                                                    {formatIDR(r.total_amount)}
                                                </td>
                                            )}
                                            <td className="px-5 py-3 text-xs">
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 font-bold ${r.status === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                                                >
                                                    {r.status}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                {r.checked_in_at ? (
                                                    <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                                                        Hadir · {formatDateTime(r.checked_in_at)}
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => router.post(`/events/${event.slug}/attendees/${r.id}/check-in`)}
                                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300"
                                                    >
                                                        Tandai Check-in
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}
