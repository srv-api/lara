import { Head, Link, usePage } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import { formatDateTime } from '../../lib/petcah';

type VerifyResponse = {
    success: boolean;
    found: boolean;
    verified: boolean;
    message?: string;
    event?: {
        title: string;
        slug: string;
        public_code: string;
        category: string;
        starts_at: string;
        city?: string | null;
        venue_name?: string | null;
        organizer_name?: string | null;
        status: string;
        kyc_verified: boolean;
        official_url: string;
    };
};

export default function Verify({ app_url }: { app_url: string }) {
    const { csrf_token } = usePage<{ csrf_token?: string }>().props;
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<VerifyResponse | null>(null);

    async function handleVerify(e: FormEvent) {
        e.preventDefault();
        const trimmed = query.trim();
        if (trimmed.length < 2) {
            setError('Masukkan tautan halaman event atau slug event.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const response = await fetch('/events/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(csrf_token ? { 'X-CSRF-TOKEN': csrf_token } : {}),
                },
                body: JSON.stringify({ query: trimmed }),
            });
            if (!response.ok) {
                throw new Error('Gagal memverifikasi halaman event. Coba beberapa saat lagi.');
            }
            const data = (await response.json()) as VerifyResponse;
            setResult(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memeriksa halaman event.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Verifikasi Halaman Event - petcah." />
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
                    <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
                        <img src="/logo.png" alt="petcah" className="h-7 w-7 rounded-md object-contain" />
                        <span>Petcah!!</span>
                    </Link>
                    <nav className="flex items-center gap-4 text-xs font-semibold text-slate-600 sm:text-sm">
                        <Link href="/events" className="hover:text-[#C20E2F]">
                            Semua Event
                        </Link>
                        <Link
                            href="/"
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                        >
                            Beranda
                        </Link>
                    </nav>
                </div>
            </header>

            <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                    <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                        Verifikasi Halaman Event
                    </h1>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                        Pastikan tautan event berasal dari domain resmi Petcah{' '}
                        <a href={app_url} className="font-semibold text-[#C20E2F] underline" target="_blank" rel="noreferrer">
                            {app_url}
                        </a>{' '}
                        dan diselenggarakan oleh organizer terverifikasi KYC.
                    </p>

                    <form onSubmit={handleVerify} className="mt-5 flex flex-col gap-3 sm:flex-row">
                        <input
                            type="text"
                            required
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Tempel tautan lengkap event (cth: petcah.id/events/12345/petcah-fest)"
                            className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                        />
                        <button
                            type="submit"
                            disabled={loading}
                            className="min-h-11 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-800 disabled:opacity-60"
                        >
                            {loading ? 'Memeriksa...' : 'Verifikasi'}
                        </button>
                    </form>

                    {error && (
                        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                            {error}
                        </div>
                    )}

                    {result && (
                        <div
                            className={`mt-6 rounded-xl border p-5 ${
                                !result.found
                                    ? 'border-rose-200 bg-rose-50'
                                    : result.verified
                                      ? 'border-emerald-200 bg-emerald-50'
                                      : 'border-amber-200 bg-amber-50'
                            }`}
                        >
                            {!result.found ? (
                                <div>
                                    <p className="text-base font-bold text-rose-800">Tidak Ditemukan</p>
                                    <p className="mt-1 text-sm text-rose-700">
                                        {result.message || 'Halaman event tidak ditemukan pada sistem resmi Petcah.'}
                                    </p>
                                </div>
                            ) : result.event ? (
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                result.verified
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-amber-600 text-white'
                                            }`}
                                        >
                                            {result.verified
                                                ? 'HALAMAN EVENT RESMI & TERVERIFIKASI'
                                                : 'EVENT TERDAFTAR (BELUM AKTIF / BELUM KYC)'}
                                        </span>
                                        <span className="text-xs font-semibold text-slate-600">
                                            {result.event.category}
                                        </span>
                                    </div>
                                    <h2 className="text-lg font-extrabold text-slate-900">{result.event.title}</h2>
                                    <div className="grid gap-1.5 text-xs text-slate-700 sm:grid-cols-2">
                                        <p>
                                            <span className="font-semibold">Kode Event:</span>{' '}
                                            <span className="font-mono">{result.event.public_code}</span>
                                        </p>
                                        <p>
                                            <span className="font-semibold">Penyelenggara:</span>{' '}
                                            {result.event.organizer_name || 'Organizer'}
                                        </p>
                                        <p>
                                            <span className="font-semibold">Status KYC:</span>{' '}
                                            {result.event.kyc_verified ? 'Terverifikasi' : 'Belum terverifikasi'}
                                        </p>
                                        <p>
                                            <span className="font-semibold">Jadwal:</span>{' '}
                                            {formatDateTime(result.event.starts_at)}
                                        </p>
                                        <p>
                                            <span className="font-semibold">Lokasi:</span>{' '}
                                            {result.event.venue_name || result.event.city || 'Online / TBA'}
                                        </p>
                                    </div>
                                    <div className="pt-2">
                                        <Link
                                            href={result.event.official_url.replace(app_url, '')}
                                            className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                                        >
                                            Buka Halaman Event Resmi
                                        </Link>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    )}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-xs font-bold text-slate-900">1. Cek Domain Resmi</p>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                            Pastikan tautan event berasal dari domain resmi {app_url}.
                        </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-xs font-bold text-slate-900">2. Penyelenggara KYC</p>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                            Setiap penyelenggara event wajib lolos verifikasi identitas KYC.
                        </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-xs font-bold text-slate-900">3. Status Event Aktif</p>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                            Pastikan halaman event berstatus aktif dan dipublikasikan secara resmi.
                        </p>
                    </div>
                </div>
            </section>
        </main>
    );
}
