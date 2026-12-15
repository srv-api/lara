import { Head, Link } from '@inertiajs/react';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    const is404 = error.status === 404;
    const is403 = error.status === 403;
    const heading = is404
        ? 'Halaman Tidak Ditemukan!'
        : is403
          ? 'Akses Ditolak!'
          : error.message || 'Terjadi Kesalahan';
    const description = is404
        ? 'Maaf, halaman yang Anda tuju tidak tersedia atau sudah dipindahkan.'
        : is403
          ? 'Maaf, Anda tidak memiliki izin untuk mengakses halaman ini.'
          : null;

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-[#0f172a]">
            <Head title={`${error.status} - ${heading}`} />
            <main className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <Link href="/" className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight">
                    <img src="/logo.png" alt="petcah" className="h-9 w-9 rounded-lg object-contain" />
                    <span>Petcah!!</span>
                </Link>
                <p className="mt-6 font-mono text-5xl font-black tracking-tight text-[#C20E2F]">
                    {error.status}
                </p>
                <h1 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">
                    {heading}
                </h1>
                {description && <p className="mt-2 text-sm text-slate-500">{description}</p>}
                <div className="mt-6">
                    <Link
                        href="/"
                        className="inline-flex items-center justify-center rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a00b26]"
                    >
                        Kembali
                    </Link>
                </div>
            </main>
        </div>
    );
}
