import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';

export default function Help() {
    const form = useForm({ name: '', email: '', message: '' });
    const page = usePage<{ auth?: { user?: unknown | null } }>();

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/bantuan');
    }

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Bantuan - Petcah" />
            {page.props.auth?.user ? (
                <DashboardNav />
            ) : (
                <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
                    <Link href="/" className="text-lg font-extrabold tracking-tight text-slate-900">
                        petcah.
                    </Link>
                </header>
            )}
            <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
                    <p className="text-sm font-bold uppercase tracking-wider text-[#C20E2F]">Pusat Bantuan</p>
                    <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                        Selalu ada untuk membantu kamu
                    </h1>
                    <p className="mt-4 leading-7 text-slate-600">
                        Punya pertanyaan seputar pembuatan event atau pembelian tiket? Jangan ragu untuk bertanya langsung melalui form di bawah ini.
                    </p>

                    <form onSubmit={submit} className="mt-8 space-y-5">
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

                        <div>
                            <label htmlFor="help-message" className="mb-2 block text-sm font-semibold text-slate-800">
                                Pesan Kamu <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                                id="help-message"
                                required
                                maxLength={5000}
                                rows={6}
                                value={form.data.message}
                                onChange={(event) => form.setData('message', event.target.value)}
                                className="w-full resize-y rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                            />
                            {form.errors.message && <p className="mt-1 text-sm text-rose-600">{form.errors.message}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex min-w-32 items-center justify-center rounded-lg bg-[#C20E2F] px-6 py-3 font-bold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {form.processing ? 'Mengirim…' : 'Kirim'}
                        </button>
                    </form>
                </div>
            </section>
        </main>
    );
}
