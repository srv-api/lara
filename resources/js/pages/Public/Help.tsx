import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';

type TicketSummary = {
    id: string;
    ticket_code: string;
    subject: string;
    status: string;
    name: string;
    email: string;
    created_at: string;
    last_reply_at?: string | null;
};

type HelpPageProps = {
    auth?: {
        user?: {
            id: string;
            name: string;
            email: string;
            role?: string;
        } | null;
    };
    status?: string | null;
    error?: string | null;
    tickets?: TicketSummary[];
    is_admin?: boolean;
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

export default function Help() {
    const page = usePage<HelpPageProps>();
    const user = page.props.auth?.user ?? null;
    const tickets = page.props.tickets ?? [];
    const isAdmin = Boolean(page.props.is_admin);

    const form = useForm<{
        subject: string;
        name: string;
        email: string;
        message: string;
        image: File | null;
    }>({
        subject: '',
        name: user?.name ?? '',
        email: user?.email ?? '',
        message: '',
        image: null,
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/bantuan', { forceFormData: true });
    }

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Bantuan & Tiket - Petcah" />
            {user ? (
                <DashboardNav />
            ) : (
                <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
                    <div className="mx-auto flex max-w-4xl items-center justify-between">
                        <Link href="/" className="text-lg font-extrabold tracking-tight text-slate-900">
                            petcah.
                        </Link>
                        <Link
                            href="/login"
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Masuk
                        </Link>
                    </div>
                </header>
            )}

            <section className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
                {!user && (page.props.status || page.props.error) && (
                    <div className="space-y-2">
                        {page.props.status && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                                {page.props.status}
                            </div>
                        )}
                        {page.props.error && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                                {page.props.error}
                            </div>
                        )}
                    </div>
                )}

                {isAdmin && (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 px-6 py-4">
                        <div>
                            <p className="text-sm font-bold text-[#C20E2F]">Mode Tim Support</p>
                            <p className="text-sm text-slate-600">
                                Kelola dan balas semua tiket bantuan pengguna dari panel admin.
                            </p>
                        </div>
                        <Link
                            href="/bantuan/admin"
                            className="rounded-lg bg-[#C20E2F] px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-800"
                        >
                            Buka Inbox Tiket Admin
                        </Link>
                    </div>
                )}

                {user && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">Tiket Bantuan Saya</h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Pantau status dan balas percakapan tiket bantuan kamu.
                                </p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                                {tickets.length} tiket
                            </span>
                        </div>

                        {tickets.length === 0 ? (
                            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-8 text-center text-sm text-slate-500">
                                Kamu belum memiliki tiket bantuan. Buat tiket baru melalui form di bawah ini.
                            </div>
                        ) : (
                            <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                                {tickets.map((ticket) => {
                                    const badge = statusBadge(ticket.status);
                                    return (
                                        <Link
                                            key={ticket.id}
                                            href={`/bantuan/tiket/${ticket.ticket_code}`}
                                            className="flex flex-col justify-between gap-3 px-4 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center"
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
                                                <p className="truncate font-semibold text-slate-900">
                                                    {ticket.subject}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500">
                                                <span>
                                                    {new Date(
                                                        ticket.last_reply_at ?? ticket.created_at,
                                                    ).toLocaleDateString('id-ID')}
                                                </span>
                                                <span className="font-semibold text-[#C20E2F]">
                                                    Lihat &amp; Balas →
                                                </span>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
                    <p className="text-sm font-bold uppercase tracking-wider text-[#C20E2F]">Pusat Bantuan</p>
                    <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Buat Tiket Bantuan</h1>
                    <p className="mt-3 leading-7 text-slate-600">
                        Punya pertanyaan seputar pembuatan event, pembayaran, atau pembelian tiket? Kirim tiket bantuan
                        di bawah ini agar tim kami bisa membalas langsung.
                    </p>

                    <form onSubmit={submit} className="mt-8 space-y-5">
                        <div>
                            <label htmlFor="help-subject" className="mb-2 block text-sm font-semibold text-slate-800">
                                Subjek / Judul Kendala <span className="text-rose-600">*</span>
                            </label>
                            <input
                                id="help-subject"
                                type="text"
                                required
                                maxLength={150}
                                placeholder="Contoh: Kendala verifikasi pembayaran tiket"
                                value={form.data.subject}
                                onChange={(event) => form.setData('subject', event.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                            />
                            {form.errors.subject && <p className="mt-1 text-sm text-rose-600">{form.errors.subject}</p>}
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                                <label htmlFor="help-name" className="mb-2 block text-sm font-semibold text-slate-800">
                                    Nama Lengkap <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    id="help-name"
                                    type="text"
                                    autoComplete="name"
                                    required
                                    maxLength={100}
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                                />
                                {form.errors.name && <p className="mt-1 text-sm text-rose-600">{form.errors.name}</p>}
                            </div>

                            <div>
                                <label htmlFor="help-email" className="mb-2 block text-sm font-semibold text-slate-800">
                                    Email <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    id="help-email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    maxLength={255}
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                                />
                                {form.errors.email && <p className="mt-1 text-sm text-rose-600">{form.errors.email}</p>}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="help-message" className="mb-2 block text-sm font-semibold text-slate-800">
                                Detail Pesan <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                                id="help-message"
                                required
                                maxLength={5000}
                                rows={5}
                                placeholder="Jelaskan kendala atau pertanyaan kamu secara detail..."
                                value={form.data.message}
                                onChange={(event) => form.setData('message', event.target.value)}
                                className="w-full resize-y rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                            />
                            {form.errors.message && <p className="mt-1 text-sm text-rose-600">{form.errors.message}</p>}
                        </div>

                        <div>
                            <label htmlFor="help-image" className="mb-2 block text-sm font-semibold text-slate-800">
                                Lampiran Gambar <span className="font-normal text-slate-500">(opsional)</span>
                            </label>
                            <input
                                id="help-image"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) => form.setData('image', event.target.files?.[0] ?? null)}
                                className="block w-full rounded-lg border border-slate-300 px-4 py-3 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-rose-50 file:px-3 file:py-2 file:font-semibold file:text-[#C20E2F]"
                            />
                            <p className="mt-1 text-xs text-slate-500">JPG, PNG, atau WebP, maksimal 4 MB.</p>
                            {form.errors.image && <p className="mt-1 text-sm text-rose-600">{form.errors.image}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex min-w-36 items-center justify-center rounded-lg bg-[#C20E2F] px-6 py-3 font-bold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {form.processing ? 'Mengirim…' : 'Kirim Tiket'}
                        </button>
                    </form>
                </div>
            </section>
        </main>
    );
}
