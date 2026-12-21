import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';

type TicketRecord = {
    id: number;
    subject: string;
    status: string;
    name: string;
    email: string;
    message: string;
    image_path?: string | null;
    created_at: string;
};

type ReplyRecord = {
    id: number;
    sender_type: string;
    sender_name: string;
    message: string;
    image_path?: string | null;
    created_at: string;
};

type HelpTicketPageProps = {
    auth?: {
        user?: {
            id: number;
            name: string;
            email: string;
            role?: string;
        } | null;
    };
    status?: string | null;
    error?: string | null;
    ticket: TicketRecord;
    ticket_code: string;
    replies: ReplyRecord[];
    is_admin: boolean;
    guest_token?: string | null;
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

export default function HelpTicket() {
    const page = usePage<HelpTicketPageProps>();
    const user = page.props.auth?.user ?? null;
    const { ticket, ticket_code, replies, is_admin, guest_token } = page.props;
    const badge = statusBadge(ticket.status);

    const tokenQuery = guest_token ? `?token=${encodeURIComponent(guest_token)}` : '';
    const replyForm = useForm<{ message: string; token: string; image: File | null }>({
        message: '',
        token: guest_token ?? '',
        image: null,
    });

    function submitReply(event: FormEvent) {
        event.preventDefault();
        replyForm.post(`/bantuan/tiket/${ticket_code}/balas${tokenQuery}`, {
            forceFormData: true,
            onSuccess: () => replyForm.reset('message', 'image'),
        });
    }

    function changeStatus(nextStatus: 'open' | 'closed') {
        router.post(`/bantuan/tiket/${ticket_code}/status${tokenQuery}`, {
            status: nextStatus,
            token: guest_token ?? '',
        });
    }

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`Tiket ${ticket_code} - Petcah`} />
            {user ? (
                <DashboardNav />
            ) : (
                <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
                    <div className="mx-auto flex max-w-4xl items-center justify-between">
                        <Link href="/" className="text-lg font-extrabold tracking-tight text-slate-900">
                            petcah.
                        </Link>
                        <Link href="/bantuan" className="text-sm font-semibold text-[#C20E2F] hover:underline">
                            Buat Tiket Baru
                        </Link>
                    </div>
                </header>
            )}

            <section className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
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

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href={is_admin ? '/bantuan/admin' : '/bantuan'}
                        className="text-sm font-semibold text-slate-600 hover:text-slate-900"
                    >
                        ← {is_admin ? 'Kembali ke Inbox Admin' : 'Kembali ke Pusat Bantuan'}
                    </Link>

                    <div className="flex items-center gap-2">
                        {ticket.status !== 'closed' ? (
                            <button
                                type="button"
                                onClick={() => changeStatus('closed')}
                                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                                Tandai Selesai
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => changeStatus('open')}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-[#C20E2F] transition hover:bg-rose-100"
                            >
                                Buka Kembali Tiket
                            </button>
                        )}
                    </div>
                </div>

                {/* Ticket Header */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                            {ticket_code}
                        </span>
                        <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${badge.className}`}>
                            {badge.label}
                        </span>
                    </div>
                    <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">{ticket.subject}</h1>
                    <p className="mt-1.5 text-sm text-slate-500">
                        Dibuat oleh <span className="font-semibold text-slate-700">{ticket.name}</span> ({ticket.email})
                        • {new Date(ticket.created_at).toLocaleString('id-ID')}
                    </p>
                </div>

                {/* Conversation Thread */}
                <div className="space-y-4">
                    {/* Original Message */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900">{ticket.name}</span>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                    Pengirim
                                </span>
                            </div>
                            <span className="text-xs text-slate-400">
                                {new Date(ticket.created_at).toLocaleString('id-ID')}
                            </span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap leading-relaxed text-slate-700">{ticket.message}</p>
                        {ticket.image_path && (
                            <div className="mt-4">
                                <a
                                    href={`/bantuan/tiket/${ticket_code}/lampiran${tokenQuery}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-block overflow-hidden rounded-xl border border-slate-200"
                                >
                                    <img
                                        src={`/bantuan/tiket/${ticket_code}/lampiran${tokenQuery}`}
                                        alt="Lampiran tiket"
                                        className="max-h-72 w-auto object-contain"
                                    />
                                </a>
                            </div>
                        )}
                    </div>

                    {/* Replies */}
                    {replies.map((reply) => {
                        const isSupport = reply.sender_type === 'admin';
                        return (
                            <div
                                key={reply.id}
                                className={`rounded-2xl border p-6 shadow-sm ${
                                    isSupport ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-white'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-900">{reply.sender_name}</span>
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                isSupport ? 'bg-[#C20E2F] text-white' : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            {isSupport ? 'Tim Support' : 'Pengguna'}
                                        </span>
                                    </div>
                                    <span className="text-xs text-slate-400">
                                        {new Date(reply.created_at).toLocaleString('id-ID')}
                                    </span>
                                </div>
                                <p className="mt-3 whitespace-pre-wrap leading-relaxed text-slate-700">
                                    {reply.message}
                                </p>
                                {reply.image_path && (
                                    <div className="mt-4">
                                        <a
                                            href={`/bantuan/tiket/${ticket_code}/balasan/${reply.id}/lampiran${tokenQuery}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-block overflow-hidden rounded-xl border border-slate-200 bg-white"
                                        >
                                            <img
                                                src={`/bantuan/tiket/${ticket_code}/balasan/${reply.id}/lampiran${tokenQuery}`}
                                                alt="Lampiran balasan"
                                                className="max-h-72 w-auto object-contain"
                                            />
                                        </a>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Reply Form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="text-lg font-bold text-slate-900">
                        {is_admin ? 'Kirim Balasan sebagai Tim Support' : 'Balas Tiket'}
                    </h2>
                    {ticket.status === 'closed' && (
                        <p className="mt-1 text-xs text-slate-500">
                            Tiket ini berstatus selesai. Mengirim balasan baru akan membuka kembali tiket ini.
                        </p>
                    )}

                    <form onSubmit={submitReply} className="mt-4 space-y-4">
                        <div>
                            <textarea
                                required
                                maxLength={5000}
                                rows={4}
                                placeholder="Tulis balasan kamu di sini..."
                                value={replyForm.data.message}
                                onChange={(event) => replyForm.setData('message', event.target.value)}
                                className="w-full resize-y rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                            />
                            {replyForm.errors.message && (
                                <p className="mt-1 text-sm text-rose-600">{replyForm.errors.message}</p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="reply-image" className="mb-1.5 block text-xs font-semibold text-slate-700">
                                Lampiran Gambar{' '}
                                <span className="font-normal text-slate-400">(opsional, maks 4 MB)</span>
                            </label>
                            <input
                                id="reply-image"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) => replyForm.setData('image', event.target.files?.[0] ?? null)}
                                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-rose-50 file:px-3 file:py-1.5 file:font-semibold file:text-[#C20E2F]"
                            />
                            {replyForm.errors.image && (
                                <p className="mt-1 text-sm text-rose-600">{replyForm.errors.image}</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={replyForm.processing}
                            className="inline-flex min-w-36 items-center justify-center rounded-lg bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {replyForm.processing ? 'Mengirim…' : 'Kirim Balasan'}
                        </button>
                    </form>
                </div>
            </section>
        </main>
    );
}
