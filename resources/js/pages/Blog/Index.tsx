import { Head, Link } from '@inertiajs/react';

const article = {
    slug: 'cara-mudah-buat-event-di-petcah-com',
    title: 'Cara Mudah Buat Event di Petcah.com',
    excerpt: 'Punya ide konser, workshop, atau meetup? Buat halaman event, atur tiket, lalu bagikan ke komunitas dalam beberapa langkah.',
    date: '12 Desember 2026',
    readTime: '4 menit baca',
};

export default function Index() {
    return (
        <main className="min-h-screen bg-[#faf9f6] text-[#171717]">
            <Head title="Blog - petcah." />
            <header className="border-b border-black/10 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
                    <Link href="/" className="text-xl font-extrabold tracking-tight">petcah<span className="text-[#C20E2F]">.</span></Link>
                    <nav className="flex items-center gap-5 text-sm font-semibold text-slate-600">
                        <Link href="/events" className="hover:text-[#C20E2F]">Event</Link>
                        <Link href="/community" className="hover:text-[#C20E2F]">Komunitas</Link>
                        <Link href="/login" className="rounded-full bg-[#C20E2F] px-4 py-2 text-white hover:bg-[#a00b26]">Masuk</Link>
                    </nav>
                </div>
            </header>
            <section className="mx-auto max-w-6xl px-5 pb-12 pt-14 sm:px-8 sm:pt-20">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#C20E2F]">Wawasan untuk kreator</p>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
                    <div><h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">Blog petcah.</h1><p className="mt-4 max-w-xl text-base leading-7 text-slate-600">Cerita, panduan, dan ide untuk membuat komunitas dan event jadi lebih hidup.</p></div>
                    <span className="font-mono text-xs uppercase tracking-widest text-slate-400">Panduan · Komunitas · Kreator</span>
                </div>
                <Link href={`/blog/${article.slug}`} className="group mt-10 grid overflow-hidden rounded-3xl bg-[#171717] text-white shadow-xl md:grid-cols-[1.15fr_0.85fr]">
                    <div className="relative min-h-64 overflow-hidden bg-[#31080d] md:min-h-[390px]">
                        <img src="/blog/cara-mudah-buat-event-petcah.png" alt="Suasana konser dengan penonton mengangkat tangan" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
                        <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#C20E2F]">Panduan event</span>
                    </div>
                    <div className="flex flex-col justify-center p-7 sm:p-10">
                        <p className="font-mono text-xs text-white/50">{article.date} <span className="px-2">·</span> {article.readTime}</p>
                        <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{article.title}</h2>
                        <p className="mt-4 text-sm leading-7 text-white/65">{article.excerpt}</p>
                        <span className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-[#ffb5bf] transition group-hover:gap-3">Baca artikel <span aria-hidden="true">→</span></span>
                    </div>
                </Link>
            </section>
            <footer className="border-t border-black/10 bg-white"><div className="mx-auto flex max-w-6xl flex-wrap gap-5 px-5 py-7 font-mono text-[10px] text-slate-500 sm:px-8"><Link href="/">petcah.com</Link><Link href="/policy">Privasi</Link><Link href="/terms">Syarat</Link></div></footer>
        </main>
    );
}
