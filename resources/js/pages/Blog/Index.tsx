import { Head, Link } from '@inertiajs/react';

const articles = [
    {
        slug: 'cara-mudah-buat-event-di-petcah-com',
        category: 'Panduan event',
        title: 'Cara Mudah Buat Event di Petcah.com',
        excerpt: 'Punya ide konser, workshop, atau meetup? Buat halaman event, atur tiket, lalu bagikan ke komunitas dalam beberapa langkah.',
        date: '12 Desember 2026',
        readTime: '4 menit baca',
        image: '/blog-image/cara-mudah-buat-event-petcah.png',
        alt: 'Suasana konser dengan penonton mengangkat tangan',
    },
    {
        slug: 'tips-sukses-mengelola-event-lari-dan-fun-run',
        category: 'Panduan running',
        title: 'Tips Sukses Mengelola Event Lari & Fun Run',
        excerpt: 'Mulai dari pengaturan kategori jarak 5K–21K, nomor BIB otomatis, hingga distribusi ukuran jersey peserta tanpa ribet.',
        date: '14 Desember 2026',
        readTime: '5 menit baca',
        image: '/cities/jakarta.jpg',
        alt: 'Suasana kota Jakarta untuk event lari pagi',
    },
    {
        slug: 'strategi-check-in-cepat-tanpa-antrean-panjang',
        category: 'Operasional event',
        title: 'Strategi Check-in Cepat Tanpa Antrean Panjang',
        excerpt: 'Optimalkan mesin check-in QR, pisahkan jalur berdasarkan zona tiket, dan siapkan tim panitia di gerbang masuk.',
        date: '14 Desember 2026',
        readTime: '4 menit baca',
        image: '/cities/bandung.jpg',
        alt: 'Gedung Sate Bandung sebagai lokasi acara komunitas',
    },
    {
        slug: '5-aplikasi-event-ticketing-indonesia',
        category: 'Rekomendasi aplikasi',
        title: '5 Aplikasi Event Ticketing untuk Mengelola Acara',
        excerpt: 'Cari platform untuk membuat event, mengatur tiket, dan memantau peserta? Ini lima opsi yang bisa dipertimbangkan, dengan Petcah di urutan pertama.',
        date: '18 Desember 2026',
        readTime: '6 menit baca',
        image: '/banners/promo-1.jpg',
        alt: 'Pengunjung menikmati acara musik',
    },
    {
        slug: 'alternatif-loket-com-5-platform-ticketing',
        category: 'Rekomendasi aplikasi',
        title: 'Selain Loket.com, Ini 5 Platform Ticketing Event',
        excerpt: 'Bandingkan Petcah, GOERS, Evento, Kreen, dan Ditix untuk menemukan alur ticketing yang sesuai dengan kebutuhan acara Anda.',
        date: '18 Desember 2026',
        readTime: '6 menit baca',
        image: '/banners/promo-2.jpg',
        alt: 'Kota Bandung sebagai latar acara komunitas',
    },
    {
        slug: 'game-simulasi-viral-macet-di-jakarta-nyelip',
        category: 'Game & teknologi',
        title: 'Game Simulasi Viral Macet Di Jakarta. NYELIP!',
        excerpt: 'Kenali game simulasi lalu lintas Nyelip! dan ikuti langkah bermainnya di ponsel atau komputer langsung dari browser.',
        date: '24 Desember 2026',
        readTime: '4 menit baca',
        image: '/cities/simulator.png',
        alt: 'Jalanan Jakarta yang ramai',
    },
];

type DbArticle = {
    slug: string;
    category: string;
    title: string;
    excerpt: string;
    image_url?: string | null;
    read_time: string;
    published_label: string;
};

export default function Index({
    dbArticles = [],
    hasDbArticles = false,
}: {
    dbArticles?: DbArticle[];
    hasDbArticles?: boolean;
}) {
    const mergedArticles = hasDbArticles
        ? [
            ...dbArticles.map((item) => ({
            slug: item.slug,
            category: item.category,
            title: item.title,
            excerpt: item.excerpt,
            date: item.published_label,
            readTime: item.read_time,
            image: item.image_url || '/blog-image/cara-mudah-buat-event-petcah.png',
            alt: item.title,
            })),
            ...articles.filter((article) => !dbArticles.some((item) => item.slug === article.slug)),
        ]
        : articles;
    const [featured, ...others] = mergedArticles;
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
                {!featured ? (
                    <div className="mt-10 rounded-3xl border border-black/10 bg-white p-10 text-center text-sm text-slate-600 shadow-sm">
                        Belum ada artikel yang dipublikasikan.
                    </div>
                ) : (
                    <>
                        <Link href={`/blog/${featured.slug}`} className="group mt-10 grid overflow-hidden rounded-3xl bg-[#171717] text-white shadow-xl md:grid-cols-[1.15fr_0.85fr]">
                            <div className="relative min-h-64 overflow-hidden bg-[#31080d] md:min-h-[390px]">
                                <img src={featured.image} alt={featured.alt} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
                                <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#C20E2F]">{featured.category}</span>
                            </div>
                            <div className="flex flex-col justify-center p-7 sm:p-10">
                                <p className="font-mono text-xs text-white/50">{featured.date} <span className="px-2">·</span> {featured.readTime}</p>
                                <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{featured.title}</h2>
                                <p className="mt-4 text-sm leading-7 text-white/65">{featured.excerpt}</p>
                                <span className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-[#ffb5bf] transition group-hover:gap-3">Baca artikel <span aria-hidden="true">→</span></span>
                            </div>
                        </Link>
                        <div className="mt-8 grid gap-6 md:grid-cols-2">
                            {others.map((item) => (
                                <Link key={item.slug} href={`/blog/${item.slug}`} className="group flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                                    <div className="relative h-52 overflow-hidden bg-slate-100">
                                        <img src={item.image} alt={item.alt} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                                        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#C20E2F]">{item.category}</span>
                                    </div>
                                    <div className="flex flex-1 flex-col p-6">
                                        <p className="font-mono text-xs text-slate-400">{item.date} · {item.readTime}</p>
                                        <h3 className="mt-3 text-xl font-bold leading-snug text-[#171717] group-hover:text-[#C20E2F]">{item.title}</h3>
                                        <p className="mt-2.5 flex-1 text-sm leading-6 text-slate-600">{item.excerpt}</p>
                                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#C20E2F]">Baca artikel <span aria-hidden="true">→</span></span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </>
                )}
            </section>
            <footer className="border-t border-black/10 bg-white"><div className="mx-auto flex max-w-6xl flex-wrap gap-5 px-5 py-7 font-mono text-[10px] text-slate-500 sm:px-8"><Link href="/">petcah.com</Link><Link href="/policy">Privasi</Link><Link href="/terms">Syarat</Link></div></footer>
        </main>
    );
}
