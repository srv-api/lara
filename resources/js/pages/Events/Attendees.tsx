import { Head, Link, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import DashboardNav from '../DashboardNav';
import { formatDateTime, formatIDR } from '../../lib/petcah';

type AttendeeDetail = {
    ktp_number?: string | null;
    name: string;
    email?: string | null;
    phone?: string | null;
    gender?: string | null;
    jersey_size?: string | null;
};

type Registration = {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    ktp_number?: string | null;
    gender?: string | null;
    zone_name?: string | null;
    quantity: number;
    seat_numbers?: string | null;
    bib_numbers?: string | null;
    jersey_size?: string | null;
    attendees_json?: string | null;
    total_amount: string | number;
    ticket_code: string;
    ticket_codes?: string | null;
    checked_in_tickets?: string | null;
    payment_status: string;
    status: string;
    checked_in_at?: string | null;
    created_at: string;
};

type ExpandedRow = {
    key: string;
    registrationId: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    ktp_number?: string | null;
    gender?: string | null;
    zone_name?: string | null;
    seat?: string | null;
    bib?: string | null;
    jersey_size?: string | null;
    ticket_code: string;
    status: string;
    payment_status: string;
    checked_in_at?: string | null;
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

    function parseJsonArray(raw: string | null | undefined): string[] {
        if (!raw) return [];
        try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
        } catch {
            return [];
        }
    }

    function parseExtraAttendees(raw: string | null | undefined): AttendeeDetail[] {
        if (!raw) return [];
        try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? (parsed as AttendeeDetail[]) : [];
        } catch {
            return [];
        }
    }

    function parseCheckedMap(raw: string | null | undefined): Record<string, string> {
        if (!raw) return {};
        try {
            const parsed: unknown = JSON.parse(raw);
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
                ? (parsed as Record<string, string>)
                : {};
        } catch {
            return {};
        }
    }

    const expandedRows: ExpandedRow[] = registrations.flatMap((r) => {
        const codes = parseTicketCodes(r.ticket_codes, r.ticket_code);
        const seats = parseJsonArray(r.seat_numbers);
        const bibs = parseJsonArray(r.bib_numbers);
        const extra = parseExtraAttendees(r.attendees_json);
        const checkedMap = parseCheckedMap(r.checked_in_tickets);
        const count = Math.max(codes.length, extra.length + 1, 1);
        const rows: ExpandedRow[] = [];
        for (let i = 0; i < count; i += 1) {
            const code = codes[i] ?? r.ticket_code;
            const attendee = i === 0 ? null : extra[i - 1];
            rows.push({
                key: `${r.id}-${i}-${code}`,
                registrationId: r.id,
                name: i === 0 ? r.name : attendee?.name || `${r.name} (Tiket #${i + 1})`,
                email: i === 0 ? r.email : attendee?.email ?? r.email,
                phone: i === 0 ? r.phone : attendee?.phone ?? null,
                ktp_number: i === 0 ? r.ktp_number : attendee?.ktp_number ?? null,
                gender: i === 0 ? r.gender : attendee?.gender ?? null,
                zone_name: r.zone_name,
                seat: seats[i] ?? (seats.length === 1 ? seats[0] : null),
                bib: bibs[i] ?? (bibs.length === 1 ? bibs[0] : null),
                jersey_size: i === 0 ? r.jersey_size : attendee?.jersey_size ?? null,
                ticket_code: code,
                status: r.status,
                payment_status: r.payment_status,
                checked_in_at: checkedMap[code] ?? r.checked_in_at ?? null,
            });
        }
        return rows;
    });

    const match = expandedRows.find((row) => row.ticket_code.toLowerCase() === lookup.trim().toLowerCase());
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
                    <div className="flex flex-wrap items-center gap-2">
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
                    {lookup.trim() && (match ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4"><div><p className="font-semibold">{match.name}</p><p className="font-mono text-xs text-slate-500">{match.ticket_code} · {match.status}</p>{match.bib && <p className="mt-1 text-xs font-bold text-sky-700">BIB: {match.bib}</p>}</div>{match.checked_in_at ? <span className="text-sm font-semibold text-emerald-700">Sudah check-in · {formatDateTime(match.checked_in_at)}</span> : <button type="button" onClick={() => router.post(`/events/${event.slug}/attendees/${match.registrationId}/check-in?ticket_code=${encodeURIComponent(match.ticket_code)}`)} className="rounded-lg bg-[#C20E2F] px-4 py-2 text-sm font-bold text-white">Konfirmasi check-in</button>}</div> : <p className="mt-3 text-sm text-amber-700">Kode tiket tidak ditemukan pada daftar peserta ini.</p>)}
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
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Check-in</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {expandedRows.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-5 py-8 text-center text-slate-500"
                                        >
                                            Belum ada peserta terdaftar.
                                        </td>
                                    </tr>
                                ) : (
                                    expandedRows.map((r) => (
                                        <tr key={r.key}>
                                            <td className="px-5 py-3">
                                                <p className="font-bold text-slate-900">{r.name}</p>
                                                {can_view_contacts && (
                                                    <p className="text-xs text-slate-500">
                                                        {[r.email, r.phone, r.ktp_number ? `NIK: ${r.ktp_number}` : null, r.gender]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-xs">
                                                <p className="font-semibold">
                                                    {r.zone_name || 'Reguler'}
                                                </p>
                                                <p className="text-slate-500">Kursi: {r.seat || 'Bebas'}</p>
                                                {r.bib && (
                                                    <p className="mt-1 font-bold text-sky-700">
                                                        BIB: {r.bib}
                                                    </p>
                                                )}
                                                {r.jersey_size && <p className="mt-1 font-semibold text-slate-700">Jersey: {r.jersey_size}</p>}
                                            </td>
                                            <td className="px-5 py-3 font-mono text-xs font-bold">
                                                {r.ticket_code}
                                            </td>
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
                                                        onClick={() =>
                                                            router.post(
                                                                `/events/${event.slug}/attendees/${r.registrationId}/check-in?ticket_code=${encodeURIComponent(r.ticket_code)}`,
                                                            )
                                                        }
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
