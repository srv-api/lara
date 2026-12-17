import { Head, Link, usePage } from '@inertiajs/react';
import DashboardNav from '../DashboardNav';
import { formatDateTime, formatIDR } from '../../lib/petcah';

type DashboardStats = {
    total_tickets: number;
    total_event_revenue: number;
    total_pendapatan: number;
    unique_attendees: number;
    confirmed_tickets_count: number;
    events_count: number;
    links_count: number;
    products_count: number;
};

type RecentReg = {
    id: number;
    event_title: string;
    event_slug: string;
    name: string;
    email: string;
    zone_name?: string | null;
    quantity: number;
    total_amount: number;
    event_total_revenue: number;
    event_total_tickets: number;
    ticket_code: string;
    created_at: string;
};

export default function Index({
    stats,
    recent_registrations,
}: {
    stats: DashboardStats;
    recent_registrations: RecentReg[];
}) {
    const user = (usePage().props as unknown as { auth?: { user?: { name: string; creator?: string | null } } }).auth?.user;
    const registrationsByEvent = new Map<string, RecentReg[]>();
    for (const registration of recent_registrations) {
        const eventRegistrations = registrationsByEvent.get(registration.event_slug) ?? [];
        eventRegistrations.push(registration);
        registrationsByEvent.set(registration.event_slug, eventRegistrations);
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Dashboard - petcah." />
            <DashboardNav />

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#C20E2F]">Overview</p>
                        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                            Selamat datang, {user?.creator || user?.name}
                        </h1>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Link
                            href="/events/create"
                            className="rounded-xl bg-[#C20E2F] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#a00b26]"
                        >
                            + Buat Event
                        </Link>
                    </div>
                </div>

                {/* 3 Real DB Stat Cards */}
                <section className="mt-6 grid gap-5 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tiket Terkonfirmasi</p>
                        <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.total_tickets}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            {stats.confirmed_tickets_count} tiket terkonfirmasi
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Pendapatan</p>
                        <p className="mt-2 text-3xl font-extrabold text-[#C20E2F]">
                            {formatIDR(stats.total_pendapatan)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Dari penjualan tiket event
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Peserta Unik</p>
                        <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.unique_attendees}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            {stats.events_count} event · {stats.links_count} shortlink · {stats.products_count} produk
                        </p>
                    </div>
                </section>

                <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div><h2 className="text-lg font-extrabold text-slate-900">Pendaftar Event &amp; Pendapatan</h2><p className="mt-1 text-xs text-slate-500">Daftar pendaftar terbaru dan pendapatan tiket, dipisah berdasarkan event.</p></div>
                        <div className="flex flex-wrap gap-2"><span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">Total Tiket Terkonfirmasi: {stats.confirmed_tickets_count.toLocaleString('id-ID')}</span><span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">Pendapatan Event: {formatIDR(stats.total_event_revenue)}</span>
                            <Link href="/events/my-events" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Kelola Event →</Link>
                        </div></div>
                    {recent_registrations.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada pendaftar event. <Link href="/events/create" className="font-semibold text-[#C20E2F] underline">Buat Event</Link> untuk mulai menerima peserta.</p> : (
                        <div className="space-y-4">
                            {Array.from(registrationsByEvent.entries()).map(([eventSlug, registrations]) => {
                                const event = registrations[0];
                                return (
                                    <div key={eventSlug} className="overflow-hidden rounded-xl border border-slate-200">
                                        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-4 py-3">
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">{event.event_title}</h3>
                                                <p className="mt-0.5 text-xs text-slate-500">{registrations.length} pendaftar terbaru · {event.event_total_tickets} tiket terkonfirmasi</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="text-xs font-bold text-emerald-700">Pendapatan {formatIDR(event.event_total_revenue)}</span>
                                                <Link href={`/events/${eventSlug}/attendees`} className="text-xs font-semibold text-[#C20E2F] hover:underline">Kelola peserta →</Link>
                                            </div>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                                                <thead className="bg-white text-[10px] uppercase tracking-wide text-slate-500"><tr>{['Kode Tiket', 'Pendaftar', 'Email', 'Zona / Jumlah', 'Pendapatan', 'Waktu'].map((label) => <th key={label} className="px-3 py-2.5">{label}</th>)}</tr></thead>
                                                <tbody className="divide-y divide-slate-100">{registrations.map((reg) => (
                                                    <tr key={reg.id}>
                                                        <td className="whitespace-nowrap px-3 py-3 font-mono font-bold text-emerald-700">{reg.ticket_code}</td>
                                                        <td className="px-3 py-3 font-semibold text-slate-800">{reg.name}</td>
                                                        <td className="px-3 py-3 text-slate-500">{reg.email}</td>
                                                        <td className="px-3 py-3 text-slate-600">{reg.zone_name || 'Reguler'} · {reg.quantity} tiket</td>
                                                        <td className="whitespace-nowrap px-3 py-3 font-bold text-emerald-700">{reg.total_amount <= 0 ? 'Gratis' : formatIDR(reg.total_amount)}</td>
                                                        <td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDateTime(reg.created_at)}</td>
                                                    </tr>
                                                ))}</tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="mt-6 rounded-xl border border-rose-100 bg-rose-50 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-5"><div className="max-w-2xl">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#C20E2F]">ANALITIK LANJUTAN</p>
                        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">Pantau seluruh performa kreator secara real-time.</h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">Buka Dashboard Lanjutan untuk melihat tren pendapatan tiket, statistik zona event, performa event, serta performa tautan.</p>
                    </div><Link href="/dashboard/advanced" className="shrink-0 rounded-lg bg-[#ff0020] px-4 py-2.5 text-xs font-bold text-white">Advanced Dashboard →</Link></div>
                </section>
            </main>
        </div>
    );
}
