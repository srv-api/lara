import { Head, Link, router } from '@inertiajs/react';
import DashboardNav from '../DashboardNav';
import { formatAgeBadge, formatDateTime, formatIDR } from '../../lib/petcah';

type ManagedEvent = {
    id: number;
    slug: string;
    title: string;
    category: string;
    event_type: string;
    age_restriction: string;
    min_age?: number | null;
    max_age?: number | null;
    starts_at: string;
    ticket_price: string | number;
    capacity?: number | null;
    registrations_count: number;
    status: string;
};
type Registration = {
    id: number;
    event_title: string;
    event_slug: string;
    name: string;
    email: string;
    phone?: string | null;
    zone_name?: string | null;
    seat_numbers?: string | null;
    quantity: number;
    total_amount: number;
    ticket_code: string;
    status: string;
    created_at: string;
};

export default function Manage({
    events,
    kyc_approved,
    total_revenue,
    total_confirmed,
    event_stats = {},
    event_roles,
    recent_registrations = [],
}: {
    events: ManagedEvent[];
    kyc_approved: boolean;
    total_revenue: number;
    total_confirmed: number;
    event_stats?: Record<string, { revenue: number; confirmed_count: number }>;
    event_roles: Record<string, string>;
    recent_registrations?: Registration[];
}) {
    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Kelola Event - petcah." />
            <DashboardNav />

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Event Saya</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Kelola acara yang Anda adakan, atur zona/sitter, pantau pendaftar, dan unduh daftar peserta.
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <Link
                            href="/events/create"
                            className="rounded-xl bg-[#C20E2F] px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#a00b26]"
                        >
                            + Buat Event Baru
                        </Link>
                    </div>
                </div>

                {!kyc_approved && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <span>
                            <strong>Verifikasi KYC Diperlukan:</strong> Anda wajib melengkapi dan menyetujui verifikasi
                            KTP &amp; NPWP sebelum dapat membuat event baru.
                        </span>
                        <Link href="/kyc" className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-bold text-white">
                            Lengkapi KYC →
                        </Link>
                    </div>
                )}

                <section className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Total Event</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">{events.length}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Tiket Terkonfirmasi</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">{total_confirmed}</p>
                        <p className="mt-1 text-xs text-slate-500">Total Tiket Terjual</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Pendapatan Event (Settled)</p>
                        <p className="mt-2 text-2xl font-extrabold text-emerald-700">{formatIDR(total_revenue)}</p>
                    </div>
                </section>

                <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {events.length === 0 ? (
                        <div className="p-12 text-center text-sm text-slate-500">
                            <h2 className="text-base font-bold text-slate-900">Anda belum mengadakan event apa pun</h2>
                            <p className="my-2">Buat Event pertama Anda untuk mulai menerima pendaftaran peserta.</p>
                            <Link
                                href="/events/create"
                                className="inline-flex rounded-lg bg-[#ff0020] px-4 py-2.5 font-bold text-white"
                            >
                                + Buat Event Pertama
                            </Link>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1000px] border-collapse text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                                    <tr>
                                        {[
                                            'Event',
                                            'Jadwal',
                                            'Format & Umur',
                                            'Status',
                                            'Harga / Zona',
                                            'Tiket',
                                            'Pendapatan',
                                            'Aksi',
                                        ].map((x) => (
                                            <th key={x} className="px-3 py-3">
                                                {x}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {events.map((ev) => {
                                        const stat = event_stats[String(ev.id)] ?? {
                                            revenue: 0,
                                            confirmed_count: ev.registrations_count,
                                        };
                                        const role = event_roles[String(ev.id)] ?? 'owner';
                                        const isOwner = role === 'owner';
                                        const canEdit = isOwner || role === 'event_manager';
                                        const roleLabel = isOwner
                                            ? 'Pemilik'
                                            : role === 'event_manager'
                                              ? 'Pengelola'
                                              : role === 'attendee_manager'
                                                ? 'Pengelola Peserta'
                                                : 'Petugas Check-in';
                                        const canViewPage = ev.status === 'published' || canEdit;
                                        return (
                                            <tr key={ev.id}>
                                                <td className="px-3 py-3">
                                                    {canViewPage ? (
                                                        <Link
                                                            href={`/events/${ev.slug}`}
                                                            className="font-bold text-slate-900"
                                                        >
                                                            {ev.title}
                                                        </Link>
                                                    ) : (
                                                        <span className="font-bold text-slate-900">{ev.title}</span>
                                                    )}
                                                    <span className="block text-[10px] text-slate-500">
                                                        {ev.category} · {roleLabel}
                                                    </span>
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                                                    {formatDateTime(ev.starts_at)}
                                                </td>
                                                <td className="px-3 py-3 text-slate-600">
                                                    <span className="block capitalize">{ev.event_type}</span>
                                                    <span className="text-[10px] font-semibold text-rose-700">
                                                        {formatAgeBadge(ev.age_restriction, ev.min_age, ev.max_age)}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <span
                                                        className={`rounded-full px-2 py-1 text-[10px] font-bold ${ev.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                                                    >
                                                        {ev.status === 'published' ? 'Published' : 'Draft'}
                                                    </span>
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                                                    {isOwner || role === 'event_manager'
                                                        ? formatIDR(Number(ev.ticket_price))
                                                        : '—'}
                                                </td>
                                                <td className="px-3 py-3 font-semibold">
                                                    {isOwner || role === 'event_manager'
                                                        ? `${stat.confirmed_count}${ev.capacity ? ` / ${ev.capacity}` : ''}`
                                                        : '—'}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 font-bold text-emerald-700">
                                                    {isOwner || role === 'event_manager'
                                                        ? formatIDR(stat.revenue)
                                                        : '—'}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        <Link
                                                            href={`/events/${ev.slug}/attendees`}
                                                            className="rounded-md border border-slate-200 px-2 py-1"
                                                        >
                                                            Peserta
                                                        </Link>
                                                        <Link
                                                            href={`/events/${ev.slug}/check-in`}
                                                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-800"
                                                        >
                                                            Mesin Check-in
                                                        </Link>
                                                        {canEdit && (
                                                            <Link
                                                                href={`/events/${ev.slug}/edit`}
                                                                className="rounded-md border border-slate-200 px-2 py-1"
                                                            >
                                                                Edit
                                                            </Link>
                                                        )}
                                                        {canViewPage && (
                                                            <Link
                                                                href={`/events/${ev.slug}`}
                                                                className="rounded-md border border-slate-200 px-2 py-1"
                                                            >
                                                                Halaman
                                                            </Link>
                                                        )}
                                                        {canEdit && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    router.put(`/events/${ev.slug}/toggle-status`)
                                                                }
                                                                className="rounded-md border border-slate-200 px-2 py-1"
                                                            >
                                                                {ev.status === 'published' ? 'Tutup' : 'Buka'}
                                                            </button>
                                                        )}
                                                        {isOwner && (
                                                            <Link
                                                                href={`/events/${ev.slug}/access`}
                                                                className="rounded-md border border-indigo-200 px-2 py-1 text-indigo-700"
                                                            >
                                                                Atur Akses
                                                            </Link>
                                                        )}
                                                        {isOwner && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (window.confirm(`Hapus event "${ev.title}"?`)) {
                                                                        router.delete(`/events/${ev.slug}`);
                                                                    }
                                                                }}
                                                                className="rounded-md border border-rose-200 px-2 py-1 text-rose-600"
                                                            >
                                                                Hapus
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <div className="mb-3 mt-8 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-extrabold text-slate-900">Daftar Pendaftar Event</h2>
                    <span className="text-xs text-slate-500">
                        Semua pendaftar terbaru, zona, kursi, dan pendapatan tiket
                    </span>
                </div>
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {recent_registrations.length === 0 ? (
                        <div className="p-10 text-center">
                            <h3 className="font-bold text-slate-900">Belum ada pendaftar event</h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Peserta yang mendaftar melalui form event Anda akan otomatis tercatat di sini.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                                    <tr>
                                        {[
                                            'Kode Tiket',
                                            'Event',
                                            'Nama Pendaftar',
                                            'Zona / Kursi',
                                            'Email & WA',
                                            'Pendapatan',
                                            'Status',
                                            'Waktu Daftar',
                                        ].map((x) => (
                                            <th key={x} className="px-3 py-3">
                                                {x}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recent_registrations.map((reg) => (
                                        <tr key={reg.id}>
                                            <td className="whitespace-nowrap px-3 py-3">
                                                <span className="rounded-md bg-emerald-50 px-2 py-1 font-mono font-bold text-emerald-700">
                                                    {reg.ticket_code}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3">
                                                <Link
                                                    href={`/events/${reg.event_slug}/attendees`}
                                                    className="font-bold text-slate-800"
                                                >
                                                    {reg.event_title}
                                                </Link>
                                            </td>
                                            <td className="px-3 py-3 font-semibold">{reg.name}</td>
                                            <td className="px-3 py-3 text-slate-600">
                                                {reg.zone_name || 'Reguler'}
                                                {reg.quantity > 1 ? ` (${reg.quantity}x)` : ''}
                                                {reg.seat_numbers ? ` · ${reg.seat_numbers}` : ''}
                                            </td>
                                            <td className="px-3 py-3 text-slate-600">
                                                {reg.email}
                                                {reg.phone ? ` · ${reg.phone}` : ''}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-3 font-bold text-emerald-700">
                                                {reg.total_amount <= 0 ? 'Gratis' : formatIDR(reg.total_amount)}
                                            </td>
                                            <td className="px-3 py-3">
                                                <span
                                                    className={`rounded-full px-2 py-1 text-[10px] font-bold ${reg.status === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                                                >
                                                    {reg.status}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-3 text-slate-500">
                                                {formatDateTime(reg.created_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
