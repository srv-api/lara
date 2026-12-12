import { Head, Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

export default function AcceptInvitation({
    event_title,
    role,
    email,
    token,
}: {
    event_title: string;
    role: string;
    email: string;
    token: string;
}) {
    const form = useForm({ token });
    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/event-invitations/accept');
    }

    return (
        <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10 text-slate-900">
            <Head title="Undangan Tim Event" />
            <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#C20E2F]">Undangan event</p>
                <h1 className="mt-2 text-2xl font-extrabold">Anda diundang bergabung</h1>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                    Terima undangan untuk membantu mengelola <strong>{event_title}</strong> sebagai{' '}
                    <strong>{role}</strong>.
                </p>
                <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    Masuk menggunakan akun terverifikasi dengan email <strong>{email}</strong>.
                </p>
                <form onSubmit={submit} className="mt-6">
                    <button
                        disabled={form.processing}
                        className="w-full rounded-lg bg-[#C20E2F] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                        {form.processing ? 'Memproses...' : 'Accept Invitation'}
                    </button>
                    {form.errors.token && <p className="mt-2 text-sm text-rose-600">{form.errors.token}</p>}
                </form>
                <Link
                    href="/login"
                    className="mt-4 block text-center text-xs font-semibold text-slate-600 hover:underline"
                >
                    Belum masuk? Login dengan email undangan
                </Link>
            </section>
        </main>
    );
}
