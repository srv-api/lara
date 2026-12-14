import { Head, Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';
import { formatDateOnly, formatDateTime, formatIDR } from '../../lib/petcah';

type Summary = {
    combined_revenue: number;
    event_revenue: number;
    ledger_income: number;
    ledger_expense: number;
    unique_supporters: number;
    confirmed_tickets: number;
    total_events: number;
    published_events: number;
    total_links: number;
    total_clicks: number;
    total_products: number;
    withdrawable_balance: number;
    pending_withdrawal: number;
};

type TrendPoint = {
    date: string;
    event_revenue: number;
    ticket_count: number;
};

type CategoryItem = { category: string; events_count: number; tickets: number; revenue: number };
type PaymentItem = { method: string; count: number; amount: number };
type SupporterItem = { name: string; email: string; count: number; total_amount: number };
type ZoneItem = {
    event_title: string;
    event_slug: string;
    zone_name: string;
    seating_type: string;
    price: number;
    registered: number;
    capacity: number | null;
    occupancy_pct: number;
    badge_color?: string;
};
type EventPerf = {
    id: number;
    title: string;
    slug: string;
    category: string;
    age_restriction: string;
    starts_at: string;
    status: string;
    capacity: number | null;
    confirmed_tickets: number;
    occupancy_pct: number;
    revenue: number;
};
type LinkPerf = { id: number; title: string; url: string; clicks: number };
type RecentReg = {
    id: number;
    event_title: string;
    name: string;
    email: string;
    zone_name?: string | null;
    quantity: number;
    total_amount: number;
    ticket_code: string;
    created_at: string;
};

export default function Advanced(props: {
    range: string;
    summary: Summary;
    revenue_trend: TrendPoint[];
    category_breakdown: CategoryItem[];
    payment_breakdown: PaymentItem[];
    top_supporters: SupporterItem[];
    zone_utilization: ZoneItem[];
    event_performance: EventPerf[];
    top_links: LinkPerf[];
    recent_registrations: RecentReg[];
    kyc_status: string;
    has_payout_account: boolean;
}) {
    const {
        range,
        summary,
        revenue_trend,
        category_breakdown,
        payment_breakdown,
        top_supporters,
        zone_utilization,
        event_performance,
        top_links,
        recent_registrations,
        kyc_status,
        has_payout_account,
    } = props;

    const withdrawForm = useForm({
        amount: '',
        bank_name: 'BCA',
        account_number: '',
        account_holder: '',
        notes: '',
    });

    function submitWithdrawal(e: FormEvent) {
        e.preventDefault();
        withdrawForm.post('/dashboard/advanced/withdrawals', {
            onSuccess: () => withdrawForm.reset('amount', 'notes'),
        });
    }

    const maxTrend = Math.max(
        1,
        ...revenue_trend.map((d) => d.event_revenue),
    );
    const maxCategory = Math.max(1, ...category_breakdown.map((c) => c.revenue));

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Advanced Dashboard - petcah." />
            <DashboardNav />

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link href="/dashboard" className="text-xs font-semibold text-[#C20E2F] hover:underline">
                            ← Kembali ke Dashboard
                        </Link>
                        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                            Advanced Creator & Event Analytics
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Semua metrik, grafik tren, dan utilisasi zona dihitung real-time dari database PostgreSQL.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
                            {[
                                ['7d', '7 Hari'],
                                ['30d', '30 Hari'],
                                ['90d', '90 Hari'],
                                ['all', 'Semua'],
                            ].map(([val, label]) => (
                                <Link
                                    key={val}
                                    href={`/dashboard/advanced?range=${val}`}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${range === val
                                            ? 'bg-[#C20E2F] text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    {label}
                                </Link>
                            ))}
                        </div>

                        <a
                            href={`/dashboard/advanced/export?range=${range}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                        >
                            Export Excel (.xlsx)
                        </a>
                    </div>
                </div>

                {/* Primary KPI Cards */}
                <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Pendapatan Gabungan</p>
                        <p className="mt-2 text-2xl font-extrabold text-[#C20E2F]">{formatIDR(summary.event_revenue + summary.ledger_income)}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            Tiket Event + Ledger Masuk
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Pendapatan Tiket Event</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">{formatIDR(summary.event_revenue)}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            {summary.confirmed_tickets} tiket terkonfirmasi ({summary.published_events}/{summary.total_events} event aktif)
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase text-slate-500">Saldo Siap Tarik</p>
                        <p className="mt-2 text-2xl font-extrabold text-emerald-700">{formatIDR(summary.withdrawable_balance)}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            Pending: {formatIDR(summary.pending_withdrawal)} · {summary.unique_supporters} pendukung unik
                        </p>
                    </div>
                </section>

                {/* Status readiness pills */}
                <section className="mt-4 flex flex-wrap gap-3 text-xs">
                    <Link href="/kyc" className={`rounded-full px-3 py-1 font-semibold ${kyc_status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        Status KYC: {kyc_status}
                    </Link>
                    <Link href="/settings" className={`rounded-full px-3 py-1 font-semibold ${has_payout_account ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        Rekening Payout: {has_payout_account ? 'Tersedia' : 'Perlu Dilengkapi'}
                    </Link>
                    <span className="rounded-full bg-slate-200 px-3 py-1 font-semibold text-slate-700">
                        Shortlink: {summary.total_links} ({summary.total_clicks} klik) · Produk Shop: {summary.total_products}
                    </span>
                </section>

                {/* Daily event revenue trend */}
                <div className="mt-6 grid gap-6 lg:grid-cols-3">
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                        <h2 className="text-base font-bold text-slate-900">Tren Pendapatan Tiket Event</h2>
                                <p className="text-xs text-slate-500">Visualisasi pemasukan harian sesuai filter periode aktif</p>
                            </div>
                            <div className="flex items-center gap-4 text-xs font-medium">
                                <span className="flex items-center gap-1.5">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" /> Tiket Event
                                </span>
                            </div>
                        </div>

                        {revenue_trend.length === 0 ? (
                            <p className="mt-10 text-center text-sm text-slate-500">Belum ada transaksi settled pada periode ini.</p>
                        ) : (
                            <div className="mt-6 flex h-56 items-end gap-2 overflow-x-auto border-b border-slate-200 pb-2">
                                {revenue_trend.map((pt) => {
                                    const total = pt.event_revenue;
                                    const hTotal = Math.max(8, Math.round((total / maxTrend) * 180));
                                    return (
                                        <div key={pt.date} className="group flex min-w-[38px] flex-1 flex-col items-center">
                                            <div className="mb-1 hidden rounded bg-slate-900 px-2 py-1 text-[10px] text-white group-hover:block">
                                                {formatIDR(total)}
                                            </div>
                                            <div className="flex w-7 flex-col justify-end overflow-hidden rounded-t-md">
                                                {hTotal > 0 && <div style={{ height: hTotal }} className="w-full bg-slate-800" />}
                                            </div>
                                            <span className="mt-1.5 text-[10px] font-medium text-slate-500">
                                                {pt.date.slice(5)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                </div>

                {/* Charts Row 2: Category Breakdown + Payment Methods + Top Supporters */}
                <div className="mt-6 grid gap-6 lg:grid-cols-3">
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Performa Kategori Event</h2>
                        {category_breakdown.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">Belum ada event.</p>
                        ) : (
                            <div className="mt-4 space-y-3">
                                {category_breakdown.map((cat) => (
                                    <div key={cat.category}>
                                        <div className="flex justify-between text-xs font-medium">
                                            <span className="truncate text-slate-700">{cat.category}</span>
                                            <span className="font-bold text-slate-900">{formatIDR(cat.revenue)}</span>
                                        </div>
                                        <div className="mt-1 h-2 w-full rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-[#C20E2F]"
                                                style={{ width: `${Math.max(4, Math.round((cat.revenue / maxCategory) * 100))}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Metode Pembayaran</h2>
                        {payment_breakdown.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">Belum ada transaksi.</p>
                        ) : (
                            <div className="mt-4 divide-y divide-slate-100">
                                {payment_breakdown.map((pm) => (
                                    <div key={pm.method} className="flex items-center justify-between py-2.5 text-sm">
                                        <div>
                                            <p className="font-semibold uppercase text-slate-800">{pm.method}</p>
                                            <p className="text-xs text-slate-500">{pm.count} transaksi</p>
                                        </div>
                                        <span className="font-bold text-slate-900">{formatIDR(pm.amount)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Top Pendukung & Pembeli</h2>
                        {top_supporters.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">Belum ada pendukung tercatat.</p>
                        ) : (
                            <div className="mt-4 divide-y divide-slate-100">
                                {top_supporters.map((sup, i) => (
                                    <div key={`${sup.name}-${i}`} className="flex items-center justify-between py-2.5 text-sm">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-slate-900">
                                                #{i + 1} {sup.name}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">{sup.count} transaksi</p>
                                        </div>
                                        <span className="font-bold text-[#C20E2F]">{formatIDR(sup.total_amount)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                {/* Zone Utilization & Event Performance */}
                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Okupansi Zona / Sitter Event</h2>
                        {zone_utilization.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">Belum ada zona/sitter yang dibuat pada event Anda.</p>
                        ) : (
                            <div className="mt-4 space-y-4">
                                {zone_utilization.map((z, idx) => (
                                    <div key={`${z.event_slug}-${z.zone_name}-${idx}`} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <span className="font-bold text-slate-900">
                                                {z.zone_name} · <span className="font-normal text-slate-600">{z.event_title}</span>
                                            </span>
                                            <span className="font-semibold text-[#C20E2F]">
                                                {z.registered} / {z.capacity ?? '∞'} ({z.occupancy_pct}%)
                                            </span>
                                        </div>
                                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                            <div
                                                className="h-full rounded-full bg-[#C20E2F]"
                                                style={{ width: `${Math.min(100, z.occupancy_pct)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Ajukan Penarikan Dana</h2>
                        <form onSubmit={submitWithdrawal} className="mt-4 grid gap-3 sm:grid-cols-2">
                            <input
                                type="number"
                                min={10000}
                                required
                                placeholder="Nominal (Rp min. 10.000)"
                                value={withdrawForm.data.amount}
                                onChange={(e) => withdrawForm.setData('amount', e.target.value)}
                                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#C20E2F]"
                            />
                            <input
                                type="text"
                                required
                                placeholder="Bank / E-Wallet (BCA, GoPay)"
                                value={withdrawForm.data.bank_name}
                                onChange={(e) => withdrawForm.setData('bank_name', e.target.value)}
                                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#C20E2F]"
                            />
                            <input
                                type="text"
                                required
                                placeholder="Nomor Rekening / Akun"
                                value={withdrawForm.data.account_number}
                                onChange={(e) => withdrawForm.setData('account_number', e.target.value)}
                                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#C20E2F]"
                            />
                            <input
                                type="text"
                                required
                                placeholder="Nama Pemilik Rekening"
                                value={withdrawForm.data.account_holder}
                                onChange={(e) => withdrawForm.setData('account_holder', e.target.value)}
                                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#C20E2F]"
                            />
                            <button
                                type="submit"
                                disabled={withdrawForm.processing}
                                className="rounded-xl bg-[#C20E2F] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#a00b26] sm:col-span-2"
                            >
                                {withdrawForm.processing ? 'Mengajukan...' : 'Ajukan Pencairan Dana'}
                            </button>
                        </form>
                    </section>
                </div>

                {/* Event Performance Table */}
                <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                        <h2 className="text-base font-bold text-slate-900">Tabel Performa Event</h2>
                        <Link href="/events/my-events" className="text-xs font-semibold text-[#C20E2F] hover:underline">
                            Kelola Semua Event →
                        </Link>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-6 py-3">Event</th>
                                    <th className="px-6 py-3">Kategori</th>
                                    <th className="px-6 py-3">Tanggal</th>
                                    <th className="px-6 py-3">Tiket Terkonfirmasi</th>
                                    <th className="px-6 py-3">Pendapatan</th>
                                    <th className="px-6 py-3">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {event_performance.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                                            Belum ada event terdaftar.
                                        </td>
                                    </tr>
                                ) : (
                                    event_performance.map((ev) => (
                                        <tr key={ev.id}>
                                            <td className="px-6 py-3 font-semibold text-slate-900">{ev.title}</td>
                                            <td className="px-6 py-3 text-xs text-slate-600">{ev.category}</td>
                                            <td className="px-6 py-3 text-xs text-slate-600">{formatDateOnly(ev.starts_at)}</td>
                                            <td className="px-6 py-3">
                                                {ev.confirmed_tickets} / {ev.capacity ?? '∞'} ({ev.occupancy_pct}%)
                                            </td>
                                            <td className="px-6 py-3 font-bold text-[#C20E2F]">{formatIDR(ev.revenue)}</td>
                                            <td className="px-6 py-3 text-xs">
                                                <Link href={`/events/${ev.slug}/attendees`} className="font-semibold text-[#C20E2F] hover:underline">
                                                    Peserta
                                                </Link>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Top Links and Recent Registrations */}
                <div className="mt-6 grid gap-6 lg:grid-cols-3">
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Top Shortlinks</h2>
                        {top_links.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">Belum ada shortlink.</p>
                        ) : (
                            <div className="mt-4 divide-y divide-slate-100 text-sm">
                                {top_links.map((l) => (
                                    <div key={l.id} className="flex items-center justify-between py-2.5">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-slate-900">{l.title}</p>
                                            <p className="truncate text-xs text-slate-400">{l.url}</p>
                                        </div>
                                        <span className="shrink-0 font-bold text-slate-700">{l.clicks} klik</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>


                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Pendaftar Terkonfirmasi</h2>
                        <div className="mt-4 divide-y divide-slate-100 text-sm">
                            {recent_registrations.length === 0 ? (
                                <p className="text-slate-500">Belum ada pendaftar.</p>
                            ) : (
                                recent_registrations.map((r) => (
                                    <div key={r.id} className="flex justify-between py-2.5">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold">{r.name}</p>
                                            <p className="truncate text-xs text-slate-500">{r.event_title}</p>
                                        </div>
                                        <span className="font-bold text-emerald-700">{formatIDR(r.total_amount)}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
}
