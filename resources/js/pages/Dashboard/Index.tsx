import { Head, Link, usePage } from '@inertiajs/react';
import DashboardNav from '../DashboardNav';
import { formatDateTime, formatIDR } from '../../lib/petcah';

type DashboardStats = {
    total_dukungan: number;
    total_tip_revenue: number;
    total_event_revenue: number;
    total_pendapatan: number;
    jumlah_pendukung: number;
    confirmed_tickets_count: number;
    events_count: number;
    links_count: number;
    products_count: number;
};

type RecentTip = {
    id: number;
    donor_name: string;
    donor_email?: string | null;
    amount: number;
    message?: string | null;
    payment_method?: string | null;
    status: string;
    created_at: string;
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
    ticket_code: string;
    created_at: string;
};

export default function Index({
    stats,
    recent_tips,
    recent_registrations,
}: {
    stats: DashboardStats;
    recent_tips: RecentTip[];
    recent_registrations: RecentReg[];
}) {
    const user = (usePage().props as unknown as { auth?: { user?: { name: string; creator?: string | null } } }).auth?.user;
    const tipSlug = user?.creator?.trim() ? user.creator : user?.name ?? '';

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
                        {tipSlug && (
                            <Link
                                href={`/tip/${encodeURIComponent(tipSlug)}`}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-rose-300 hover:text-[#C20E2F]"
                            >
                                Lihat Halaman Tip ↗
                            </Link>
                        )}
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
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Dukungan</p>
                        <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.total_dukungan}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            Tip sukses + {stats.confirmed_tickets_count} tiket terkonfirmasi
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Pendapatan</p>
                        <p className="mt-2 text-3xl font-extrabold text-[#C20E2F]">
                            {formatIDR(stats.total_pendapatan)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            Tip: {formatIDR(stats.total_tip_revenue)} · Event: {formatIDR(stats.total_event_revenue)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Jumlah Pendukung</p>
                        <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.jumlah_pendukung}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            {stats.events_count} event · {stats.links_count} shortlink · {stats.products_count} produk
                        </p>
                    </div>
                </section>

                <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900">Riwayat Tip Penonton</h2>
                            <p className="mt-1 text-xs text-slate-500">Daftar donasi yang masuk melalui halaman tipping stream Anda.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3"><span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">Tip terkumpul: {formatIDR(stats.total_tip_revenue)}</span><Link href="/dashboard/advanced" className="text-xs font-semibold text-[#C20E2F] hover:underline">Lihat analitik →</Link></div>
                    </div>
                    {recent_tips.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada tip yang masuk.</p> : (
                        <div className="overflow-x-auto"><table className="w-full min-w-[650px] border-collapse text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Donatur', 'Nominal', 'Pesan', 'Status'].map(x => <th key={x} className="px-3 py-2.5">{x}</th>)}</tr></thead>
                            <tbody className="divide-y divide-slate-100">{recent_tips.map(tip => <tr key={tip.id}>
                                <td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDateTime(tip.created_at)}</td><td className="px-3 py-3 font-semibold text-slate-800">{tip.donor_name}</td>
                                <td className="whitespace-nowrap px-3 py-3 font-bold text-emerald-700">{formatIDR(tip.amount)}</td><td className="max-w-xs truncate px-3 py-3 text-slate-500">{tip.message || '-'}</td>
                                <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${['settlement', 'capture'].includes(tip.status) ? 'bg-emerald-50 text-emerald-700' : tip.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{tip.status === 'settlement' || tip.status === 'capture' ? 'In' : tip.status.charAt(0).toUpperCase() + tip.status.slice(1)}</span></td>
                            </tr>)}</tbody>
                        </table></div>
                    )}
                </section>

                <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div><h2 className="text-lg font-extrabold text-slate-900">Pendaftar Event &amp; Pendapatan</h2><p className="mt-1 text-xs text-slate-500">Daftar peserta yang mendaftar event Anda beserta pendapatan tiket.</p></div>
                        <div className="flex flex-wrap gap-2"><span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">Total Pendaftar: {stats.confirmed_tickets_count.toLocaleString('id-ID')}</span><span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">Pendapatan Event: {formatIDR(stats.total_event_revenue)}</span>
                            <Link href="/events/my-events" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Kelola Event →</Link>
                        </div></div>
                    {recent_registrations.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada pendaftar event. <Link href="/events/create" className="font-semibold text-[#C20E2F] underline">Buat Event</Link> untuk mulai menerima peserta.</p> : (
                        <div className="overflow-x-auto"><table className="w-full min-w-[800px] border-collapse text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr>{['Kode Tiket', 'Event', 'Pendaftar', 'Email / WA', 'Pendapatan', 'Status', 'Waktu'].map(x => <th key={x} className="px-3 py-2.5">{x}</th>)}</tr></thead>
                            <tbody className="divide-y divide-slate-100">{recent_registrations.map(reg => <tr key={reg.id}>
                                <td className="whitespace-nowrap px-3 py-3 font-mono font-bold text-emerald-700">{reg.ticket_code}</td><td className="px-3 py-3 font-semibold text-slate-800"><Link href={`/events/${reg.event_slug}/attendees`} className="hover:text-[#C20E2F]">{reg.event_title}</Link></td>
                                <td className="px-3 py-3 font-semibold text-slate-800">{reg.name}<span className="block text-[10px] font-normal text-slate-500">{reg.zone_name || 'Reguler'} ({reg.quantity}x)</span></td><td className="px-3 py-3 text-slate-500">{reg.email}</td>
                                <td className="whitespace-nowrap px-3 py-3 font-bold text-emerald-700">{reg.total_amount <= 0 ? 'Gratis' : formatIDR(reg.total_amount)}</td><td className="px-3 py-3"><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">Confirmed</span></td><td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDateTime(reg.created_at)}</td>
                            </tr>)}</tbody>
                        </table></div>
                    )}
                </section>

                <section className="mt-6 rounded-xl border border-rose-100 bg-rose-50 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-5"><div className="max-w-2xl">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#C20E2F]">ANALITIK LANJUTAN</p>
                        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">Pantau seluruh performa kreator secara real-time.</h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">Buka Advanced Dashboard untuk melihat grafik pendapatan, statistik tiket &amp; zona event, daftar pendukung terbaik, serta performa tautan langsung dari database.</p>
                    </div><Link href="/dashboard/advanced" className="shrink-0 rounded-lg bg-[#ff0020] px-4 py-2.5 text-xs font-bold text-white">Advanced Dashboard →</Link></div>
                </section>
            </main>
        </div>
    );
}
