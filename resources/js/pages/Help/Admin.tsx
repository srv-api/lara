import { Head, Link, usePage } from '@inertiajs/react';
import DashboardNav from '../DashboardNav';

type TicketSummary = {
    id: number;
    ticket_code: string;
    subject: string;
    status: string;
    name: string;
    email: string;
    created_at: string;
    last_reply_at?: string | null;
};

type AdminHelpProps = {
    tickets: TicketSummary[];
    active_status: string;
};

function statusBadge(status: string) {
    switch (status) {
        case 'answered':
            return { label: 'Dibalas', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        case 'closed':
            return { label: 'Selesai', className: 'bg-slate-100 text-slate-600 border-slate-200' };
        default:
            return { label: 'Menunggu Balasan', className: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
}

export default function HelpAdmin() {
    const { tickets, active_status } = usePage<AdminHelpProps>().props;

    const tabs = [
        { key: 'all', label: 'Semua', href: '/bantuan/admin' },
        { key: 'open', label: 'Menunggu', href: '/bantuan/admin?status=open' },
        { key: 'answered', label: 'Dibalas', href: '/bantuan/admin?status=answered' },
        { key: 'closed', label: 'Selesai', href: '/bantuan/admin?status=closed' },
    ];

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Inbox Tiket Bantuan Admin - Petcah" />
            <DashboardNav />

            <section className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#C20E2F]">Admin Support</p>
                        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                            Inbox Tiket Bantuan
                        </h1>
                    </div>
                    <Link
                        href="/bantuan"
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                        Halaman Bantuan Publik
                    </Link>
                </div>

                <div className="flex flex-wrap gap-2">
                    {tabs.map((tab) => {
                        const active = active_status === tab.key;
                        return (
                            <Link
                                key={tab.key}
                                href={tab.href}
                                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                                    active
                                        ? 'bg-[#C20E2F] text-white'
                                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                {tab.label}
                            </Link>
                        );
                    })}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {tickets.length === 0 ? (
                        <div className="px-6 py-12 text-center text-sm text-slate-500">
                            Tidak ada tiket bantuan untuk filter ini.
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {tickets.map((ticket) => {
                                const badge = statusBadge(ticket.status);
                                return (
                                    <Link
                                        key={ticket.id}
                                        href={`/bantuan/tiket/${ticket.ticket_code}`}
                                        className="flex flex-col justify-between gap-3 px-6 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center"
                                    >
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs font-bold text-[#C20E2F]">
                                                    {ticket.ticket_code}
                                                </span>
                                                <span
                                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                                                >
                                                    {badge.label}
                                                </span>
                                            </div>
                                            <p className="truncate font-semibold text-slate-900">{ticket.subject}</p>
                                            <p className="text-xs text-slate-500">
                                                {ticket.name} ({ticket.email})
                                            </p>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-4 text-xs text-slate-500">
                                            <span>
                                                {new Date(ticket.last_reply_at ?? ticket.created_at).toLocaleString(
                                                    'id-ID',
                                                )}
                                            </span>
                                            <span className="font-semibold text-[#C20E2F]">Buka &amp; Balas →</span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}
