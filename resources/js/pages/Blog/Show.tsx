import { Head, Link } from '@inertiajs/react';

const steps = [
    { title: 'Masuk ke akun Petcah', body: 'Buka Petcah.com dan masuk ke akun kreator Anda. Belum punya akun? Daftar terlebih dahulu agar event tersimpan di dashboard.' },
    { title: 'Buka halaman Buat Event', body: 'Pilih menu Event, lalu tekan tombol Buat Event. Anda akan masuk ke formulir untuk menyusun halaman acara.' },
    { title: 'Lengkapi informasi acara', body: 'Isi nama dan deskripsi event, kategori, jenis acara, jadwal, serta informasi lokasi atau tautan online. Gunakan deskripsi yang jelas agar calon peserta tahu apa yang akan mereka ikuti.' },
    { title: 'Atur tiket dan kapasitas', body: 'Tentukan apakah event gratis atau berbayar, harga tiket, dan jumlah peserta yang tersedia. Periksa kembali detail harga dan kuota sebelum menyimpan.' },
    { title: 'Tambahkan banner dan publikasikan', body: 'Pilih gambar banner yang mewakili acara. Setelah semua informasi diperiksa, simpan event dan bagikan tautannya melalui media sosial atau komunitas Anda.' },
];

export default function Show() {
    return (
        <main className="min-h-screen bg-[#faf9f6] text-[#171717]">
            <Head title="Cara Mudah Buat Event di Petcah.com - Blog petcah." />
            <header className="border-b border-black/10 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8"><Link href="/" className="text-xl font-extrabold tracking-tight">petcah<span className="text-[#C20E2F]">.</span></Link><Link href="/blog" className="text-sm font-semibold text-slate-600 hover:text-[#C20E2F]">← Semua artikel</Link></div>
            </header>
            <article className="mx-auto max-w-4xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
                <nav className="font-mono text-xs text-slate-400"><Link href="/blog" className="hover:text-[#C20E2F]">Blog</Link><span className="px-2">/</span><span className="text-slate-600">Panduan event</span></nav>
                <header className="mt-8"><span className="rounded-full bg-[#C20E2F]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#C20E2F]">Panduan event</span><h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">Cara Mudah Buat Event di Petcah.com</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">Siapkan acara dan temukan pesertanya. Dengan Petcah, Anda bisa menyusun halaman event dan membagikannya ke komunitas dalam beberapa langkah.</p><p className="mt-5 font-mono text-xs text-slate-400">12 Desember 2026 <span className="px-2">·</span> 4 menit baca</p></header>
                <div className="relative mt-10 min-h-64 overflow-hidden rounded-3xl bg-[#31080d] sm:min-h-[420px]">
                    <img src="/blog/cara-mudah-buat-event-petcah.png" alt="Cara mudah buat event di Petcah.com" className="absolute inset-0 h-full w-full object-cover" />
                </div>
                <div className="prose mt-10 max-w-none text-[15px] leading-8 text-slate-700">
                    <p>Mengadakan konser, workshop, webinar, atau meetup komunitas kini lebih praktis. Halaman event membantu Anda menyampaikan informasi acara, mengatur tiket, dan mengarahkan peserta ke satu tautan yang mudah dibagikan.</p>
                    <h2 className="mt-10 text-2xl font-bold tracking-tight text-[#171717]">Cara membuat event di Petcah</h2>
                    <div className="mt-6 space-y-0 divide-y divide-black/10 border-y border-black/10">{steps.map((step, index) => <section key={step.title} className="grid gap-3 py-6 sm:grid-cols-[3rem_1fr]"><span className="font-mono text-sm font-bold text-[#C20E2F]">0{index + 1}</span><div><h3 className="text-lg font-bold text-[#171717]">{step.title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{step.body}</p></div></section>)}</div>
                    <h2 className="mt-10 text-2xl font-bold tracking-tight text-[#171717]">Sebelum membagikan event</h2>
                    <p className="mt-4">Cek kembali tanggal, zona waktu, lokasi, harga, dan kapasitas tiket. Pastikan banner dan deskripsi sudah mewakili acara Anda. Setelah siap, bagikan tautan event kepada audiens agar mereka dapat melihat detail dan mendaftar.</p>
                </div>
                <aside className="mt-12 rounded-3xl bg-[#171717] p-7 text-white sm:p-9"><p className="font-mono text-xs uppercase tracking-[0.2em] text-[#ffb5bf]">Siap mulai?</p><h2 className="mt-3 text-2xl font-bold">Wujudkan event Anda di Petcah.</h2><p className="mt-2 text-sm leading-6 text-white/60">Buat halaman acara dan mulai ajak komunitas bergabung.</p><Link href="/events/create" className="mt-6 inline-flex rounded-full bg-[#C20E2F] px-5 py-3 text-sm font-bold text-white hover:bg-[#a00b26]">Buat Event <span className="ml-2">→</span></Link></aside>
                <div className="mt-10 border-t border-black/10 pt-6"><Link href="/blog" className="text-sm font-semibold text-[#C20E2F]">← Kembali ke Blog petcah.</Link></div>
            </article>
        </main>
    );
}
