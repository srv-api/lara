import { Head, Link } from '@inertiajs/react';

type Article = {
    slug: string;
    category: string;
    title: string;
    subtitle: string;
    date: string;
    readTime: string;
    image: string;
    intro: string;
    sectionTitle: string;
    steps: { title: string; body: string }[];
    closingTitle: string;
    closingBody: string;
    recommendations?: { name: string; description: string; url: string }[];
};

const ARTICLES: Record<string, Article> = {
    'cara-mudah-buat-event-di-petcah-com': {
        slug: 'cara-mudah-buat-event-di-petcah-com',
        category: 'Panduan event',
        title: 'Cara Mudah Buat Event di Petcah.com',
        subtitle: 'Siapkan acara dan temukan pesertanya. Dengan Petcah, Anda bisa menyusun halaman event dan membagikannya ke komunitas dalam beberapa langkah.',
        date: '12 Desember 2026',
        readTime: '4 menit baca',
        image: '/blog-image/cara-mudah-buat-event-petcah.png',
        intro: 'Mengadakan konser, workshop, webinar, atau meetup komunitas kini lebih praktis. Halaman event membantu Anda menyampaikan informasi acara, mengatur tiket, dan mengarahkan peserta ke satu tautan yang mudah dibagikan.',
        sectionTitle: 'Cara membuat event di Petcah',
        steps: [
            { title: 'Masuk ke akun Petcah', body: 'Buka Petcah.com dan masuk ke akun kreator Anda. Belum punya akun? Daftar terlebih dahulu agar event tersimpan di dashboard.' },
            { title: 'Buka halaman Buat Event', body: 'Pilih menu Event, lalu tekan tombol Buat Event. Anda akan masuk ke formulir untuk menyusun halaman acara.' },
            { title: 'Lengkapi informasi acara', body: 'Isi nama dan deskripsi event, kategori, jenis acara, jadwal, serta informasi lokasi atau tautan online. Gunakan deskripsi yang jelas agar calon peserta tahu apa yang akan mereka ikuti.' },
            { title: 'Atur tiket dan kapasitas', body: 'Tentukan apakah event gratis atau berbayar, harga tiket, dan jumlah peserta yang tersedia. Periksa kembali detail harga dan kuota sebelum menyimpan.' },
            { title: 'Tambahkan banner dan publikasikan', body: 'Pilih gambar banner yang mewakili acara. Setelah semua informasi diperiksa, simpan event dan bagikan tautannya melalui media sosial atau komunitas Anda.' },
        ],
        closingTitle: 'Sebelum membagikan event',
        closingBody: 'Cek kembali tanggal, zona waktu, lokasi, harga, dan kapasitas tiket. Pastikan banner dan deskripsi sudah mewakili acara Anda. Setelah siap, bagikan tautan event kepada audiens agar mereka dapat melihat detail dan mendaftar.',
    },
    'tips-sukses-mengelola-event-lari-dan-fun-run': {
        slug: 'tips-sukses-mengelola-event-lari-dan-fun-run',
        category: 'Panduan running',
        title: 'Tips Sukses Mengelola Event Lari & Fun Run',
        subtitle: 'Mulai dari pembagian kategori jarak, penomoran BIB otomatis, hingga pengelolaan race pack dan jersey peserta.',
        date: '14 Desember 2026',
        readTime: '5 menit baca',
        image: '/cities/jakarta.jpg',
        intro: 'Event lari membutuhkan ketelitian data peserta yang lebih tinggi dibanding acara biasa karena setiap pelari memerlukan nomor BIB unik, data identitas valid, dan ukuran jersey yang sesuai.',
        sectionTitle: 'Langkah menyiapkan event lari di Petcah',
        steps: [
            { title: 'Gunakan Template Running', body: 'Saat membuat event, pilih Template Running agar kategori jarak seperti 5K, 10K, dan Half Marathon langsung tersusun beserta prefix BIB masing-masing.' },
            { title: 'Aktifkan penomoran BIB otomatis', body: 'Tentukan awalan BIB, angka mulai, dan jumlah digit. Sistem akan menerbitkan nomor BIB secara berurutan begitu pembayaran peserta terkonfirmasi.' },
            { title: 'Siapkan opsi jersey (opsional)', body: 'Unggah foto desain jersey dan tentukan ukuran serta stok yang tersedia jika race pack menyertakan jersey.' },
            { title: 'Validasi identitas unik per peserta', body: 'Pastikan setiap peserta mengisi NIK dan data diri yang berbeda sehingga proses pengambilan race pack dan check-in di hari H berjalan tertib.' },
        ],
        closingTitle: 'Menjelang hari perlombaan',
        closingBody: 'Ekspor daftar peserta beserta nomor BIB dalam format CSV dari halaman Peserta untuk memudahkan panitia saat pembagian race pack.',
    },
    'strategi-check-in-cepat-tanpa-antrean-panjang': {
        slug: 'strategi-check-in-cepat-tanpa-antrean-panjang',
        category: 'Operasional event',
        title: 'Strategi Check-in Cepat Tanpa Antrean Panjang',
        subtitle: 'Kurangi penumpukan di pintu masuk dengan pemindaian kode tiket QR, pembagian peran tim, dan alur gerbang yang rapi.',
        date: '14 Desember 2026',
        readTime: '4 menit baca',
        image: '/cities/bandung.jpg',
        intro: 'Kesan pertama peserta dimulai dari gerbang masuk. Proses verifikasi tiket yang lambat dapat menyebabkan antrean panjang dan mengganggu jadwal dimulainya acara.',
        sectionTitle: 'Cara mempercepat proses check-in',
        steps: [
            { title: 'Undang tim panitia check-in', body: 'Gunakan fitur Akses Tim Event untuk mengundang petugas khusus dengan peran Check-in Staff tanpa perlu membagikan akses finansial.' },
            { title: 'Gunakan Mesin Check-in kamera', body: 'Buka halaman Check-in Station di ponsel atau laptop panitia, lalu aktifkan kamera untuk memindai barcode atau mengetik kode tiket secara langsung.' },
            { title: 'Satu kode tiket per peserta', body: 'Untuk pesanan lebih dari satu tiket, setiap tiket memiliki kode unik tersendiri sehingga peserta dalam satu rombongan tetap bisa check-in terpisah.' },
            { title: 'Pisahkan jalur berdasarkan zona', body: 'Siapkan papan petunjuk jelas antara jalur VIP, Reguler, dan penukaran kendala agar arus masuk tetap lancar.' },
        ],
        closingTitle: 'Pantau kehadiran secara langsung',
        closingBody: 'Statistik jumlah peserta yang sudah check-in dapat dipantau langsung dari halaman Peserta sehingga panitia tahu kapan acara siap dimulai.',
    },
    '5-aplikasi-event-ticketing-indonesia': {
        slug: '5-aplikasi-event-ticketing-indonesia',
        category: 'Rekomendasi aplikasi',
        title: '5 Aplikasi Event Ticketing untuk Mengelola Acara',
        subtitle: 'Pilihan platform untuk membuat event, mengelola tiket, dan menangani peserta. Urutan ini adalah panduan editorial berdasarkan kecocokan fitur untuk penyelenggara, bukan peringkat resmi.',
        date: '18 Desember 2026',
        readTime: '6 menit baca',
        image: '/banners/promo-1.jpg',
        intro: 'Memilih platform ticketing sebaiknya dimulai dari kebutuhan acara: jenis tiket, cara peserta mendaftar, proses check-in, laporan, dan kanal promosi. Berikut lima opsi yang dapat Anda cek langsung sebelum menentukan pilihan.',
        sectionTitle: '5 platform event ticketing yang bisa dipertimbangkan',
        steps: [],
        recommendations: [
            { name: 'Petcah', description: 'Pilihan pertama untuk membuat halaman event, mengatur zona dan kuota tiket, mengelola pendaftar, serta memantau penjualan dari dashboard kreator.', url: '/events/create' },
            { name: 'LOKET', description: 'Platform ticketing management untuk pengelolaan tiket dan event, termasuk distribusi tiket, promo, dan fitur check-in.', url: 'https://www.loket.com/creator' },
            { name: 'GOERS Experience Manager', description: 'Menyediakan pengelolaan event dan atraksi, penjualan tiket online, laporan, widget, serta aplikasi ticket scanner.', url: 'https://www.goersapp.com/gem/experiencemanager' },
            { name: 'Evento', description: 'Platform ticketing untuk organizer dengan fitur yang dapat ditinjau berdasarkan kebutuhan operasional acara.', url: 'https://www.evento.id/partner' },
            { name: 'Kreen', description: 'Menyediakan layanan ticketing online dan dukungan check-in untuk penyelenggara acara.', url: 'https://event.kreenconnect.com/' },
        ],
        closingTitle: 'Pilih berdasarkan kebutuhan acara',
        closingBody: 'Bandingkan alur pembuatan event, metode pembayaran, biaya layanan, pencairan dana, dukungan check-in, dan bantuan untuk organizer. Pastikan juga membaca syarat terbaru di situs masing-masing platform sebelum mulai menjual tiket.',
    },
    'alternatif-loket-com-5-platform-ticketing': {
        slug: 'alternatif-loket-com-5-platform-ticketing',
        category: 'Rekomendasi aplikasi',
        title: 'Selain Loket.com, Ini 5 Platform Ticketing Event',
        subtitle: 'Sedang mencari opsi selain Loket.com? Berikut lima platform untuk dibandingkan, dengan Petcah di urutan pertama sebagai pilihan untuk mengelola event dan tiket.',
        date: '18 Desember 2026',
        readTime: '6 menit baca',
        image: '/banners/promo-2.jpg',
        intro: 'Setiap penyelenggara punya kebutuhan berbeda. Sebelum berpindah platform, periksa fitur yang paling penting untuk acara Anda, mulai dari pengaturan tiket hingga check-in dan laporan penjualan. Daftar ini disusun sebagai titik awal riset, bukan klaim bahwa satu layanan cocok untuk semua acara.',
        sectionTitle: '5 alternatif ticketing yang layak masuk daftar riset',
        steps: [],
        recommendations: [
            { name: 'Petcah', description: 'Buat halaman acara, atur kategori dan kuota tiket, kelola pendaftar, dan pantau penjualan melalui dashboard kreator.', url: '/events/create' },
            { name: 'GOERS Experience Manager', description: 'Kelola event atau atraksi, penjualan tiket online, laporan, widget, dan ticket scanner.', url: 'https://www.goersapp.com/gem/experiencemanager' },
            { name: 'Evento', description: 'Cek pilihan ticketing dan fitur untuk organizer langsung pada halaman layanan resminya.', url: 'https://www.evento.id/partner' },
            { name: 'Kreen', description: 'Pertimbangkan untuk kebutuhan ticketing online dan proses check-in acara.', url: 'https://event.kreenconnect.com/' },
            { name: 'Ditix', description: 'Platform tiket event untuk membantu penyelenggara membuat event dan mengelola tiket dari dashboard.', url: 'https://ditix.id/tentang' },
        ],
        closingTitle: 'Bandingkan sebelum menentukan',
        closingBody: 'Cocokkan biaya, cara pencairan, metode pembayaran, dukungan peserta, fitur check-in, dan kebutuhan data acara. Informasi layanan dapat berubah, jadi konfirmasi detail terbaru kepada masing-masing penyedia.',
    },
    'game-simulasi-viral-macet-di-jakarta-nyelip': {
        slug: 'game-simulasi-viral-macet-di-jakarta-nyelip',
        category: 'Game & teknologi',
        title: 'Game Simulasi Viral Macet Di Jakarta. NYELIP!',
        subtitle: 'Coba simulasi menyelip di tengah lalu lintas TB Simatupang langsung dari browser, tanpa instal aplikasi.',
        date: '24 Desember 2026',
        readTime: '4 menit baca',
        image: '/cities/simulator.png',
        intro: 'Nyelip! adalah game peramban bertema lalu lintas Jakarta yang mengajak pemain melewati kepadatan Jalan TB Simatupang. Menurut informasi yang diberikan Petcah.com, game ini dibuat studio teknologi INSYNTIVE dan dipopulerkan Dhany Indraswara. Pemain dapat membukanya melalui browser di ponsel atau komputer tanpa registrasi akun.',
        sectionTitle: '6 langkah mulai bermain Nyelip!',
        steps: [
            { title: 'Buka game di browser', body: 'Kunjungi situs resmi Nyelip! di insyntive.com/tbsimatupang/ melalui browser pada ponsel atau komputer.' },
            { title: 'Masukkan nama panggilan', body: 'Isi nickname yang ingin ditampilkan sebagai identitas Anda di papan peringkat.' },
            { title: 'Pilih motor dan kamera', body: 'Pilih jenis sepeda motor yang tersedia dan atur sudut pandang kamera sesuai kenyamanan.' },
            { title: 'Mulai melaju', body: 'Tekan atau ketuk tombol GAS! untuk memulai permainan di jalur yang padat.' },
            { title: 'Gunakan kontrol sesuai perangkat', body: 'Di ponsel, arahkan motor dengan joystick virtual di layar sentuh. Di komputer, gunakan tombol arah pada keyboard.' },
            { title: 'Kirim skor setelah finis', body: 'Selesaikan lintasan dari kawasan Lebak Bulus menuju Pasar Rebo, lalu kirim hasil permainan agar skor tercatat di papan peringkat.' },
        ],
        closingTitle: 'Siap mencoba?',
        closingBody: 'Buka situs resmi Nyelip! melalui browser dan ikuti petunjuk di layar. Informasi popularitas dan jumlah pemain dalam sumber artikel merujuk pada laporan per 24 Desember 2026.',
    },
};

type DbArticle = {
    slug: string;
    category: string;
    title: string;
    excerpt: string;
    content: string;
    image_url?: string | null;
    read_time: string;
    published_label: string;
};

export default function Show({
    slug = 'cara-mudah-buat-event-di-petcah-com',
    dbArticle,
}: {
    slug?: string;
    dbArticle?: DbArticle | null;
}) {
    if (dbArticle) {
        const blocks = dbArticle.content
            .split(/\n{2,}/)
            .map((part) => part.trim())
            .filter(Boolean);
        return (
            <main className="min-h-screen bg-[#faf9f6] text-[#171717]">
                <Head title={`${dbArticle.title} - Blog petcah.`} />
                <header className="border-b border-black/10 bg-white">
                    <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
                        <Link href="/" className="text-xl font-extrabold tracking-tight">petcah<span className="text-[#C20E2F]">.</span></Link>
                        <Link href="/blog" className="text-sm font-semibold text-slate-600 hover:text-[#C20E2F]">← Semua artikel</Link>
                    </div>
                </header>
                <article className="mx-auto max-w-4xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
                    <nav className="font-mono text-xs text-slate-400">
                        <Link href="/blog" className="hover:text-[#C20E2F]">Blog</Link>
                        <span className="px-2">/</span>
                        <span className="text-slate-600">{dbArticle.category}</span>
                    </nav>
                    <header className="mt-8">
                        <span className="rounded-full bg-[#C20E2F]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#C20E2F]">{dbArticle.category}</span>
                        <h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">{dbArticle.title}</h1>
                        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">{dbArticle.excerpt}</p>
                        <p className="mt-5 font-mono text-xs text-slate-400">{dbArticle.published_label} <span className="px-2">·</span> {dbArticle.read_time}</p>
                    </header>
                    {dbArticle.image_url && (
                        <div className="relative mt-10 min-h-64 overflow-hidden rounded-3xl bg-[#31080d] sm:min-h-[420px]">
                            <img src={dbArticle.image_url} alt={dbArticle.title} className="absolute inset-0 h-full w-full object-cover" />
                        </div>
                    )}
                    <div className="prose mt-10 max-w-none space-y-5 text-[15px] leading-8 text-slate-700">
                        {blocks.map((block, index) =>
                            block.startsWith('## ') ? (
                                <h2 key={index} className="mt-10 text-2xl font-bold tracking-tight text-[#171717]">{block.slice(3)}</h2>
                            ) : (
                                <p key={index} className="whitespace-pre-line">{block}</p>
                            ),
                        )}
                    </div>
                    <aside className="mt-12 rounded-3xl bg-[#171717] p-7 text-white sm:p-9">
                        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#ffb5bf]">Siap mulai?</p>
                        <h2 className="mt-3 text-2xl font-bold">Wujudkan event Anda di Petcah.</h2>
                        <p className="mt-2 text-sm leading-6 text-white/60">Buat halaman acara dan mulai ajak komunitas bergabung.</p>
                        <Link href="/events/create" className="mt-6 inline-flex rounded-full bg-[#C20E2F] px-5 py-3 text-sm font-bold text-white hover:bg-[#a00b26]">Buat Event <span className="ml-2">→</span></Link>
                    </aside>
                    <div className="mt-10 border-t border-black/10 pt-6"><Link href="/blog" className="text-sm font-semibold text-[#C20E2F]">← Kembali ke Blog petcah.</Link></div>
                </article>
            </main>
        );
    }

    const article = ARTICLES[slug] ?? ARTICLES['cara-mudah-buat-event-di-petcah-com'];
    return (
        <main className="min-h-screen bg-[#faf9f6] text-[#171717]">
            <Head title={`${article.title} - Blog petcah.`} />
            <header className="border-b border-black/10 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8"><Link href="/" className="text-xl font-extrabold tracking-tight">petcah<span className="text-[#C20E2F]">.</span></Link><Link href="/blog" className="text-sm font-semibold text-slate-600 hover:text-[#C20E2F]">← Semua artikel</Link></div>
            </header>
            <article className="mx-auto max-w-4xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
                <nav className="font-mono text-xs text-slate-400"><Link href="/blog" className="hover:text-[#C20E2F]">Blog</Link><span className="px-2">/</span><span className="text-slate-600">{article.category}</span></nav>
                <header className="mt-8"><span className="rounded-full bg-[#C20E2F]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#C20E2F]">{article.category}</span><h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">{article.title}</h1><p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">{article.subtitle}</p><p className="mt-5 font-mono text-xs text-slate-400">{article.date} <span className="px-2">·</span> {article.readTime}</p></header>
                <div className="relative mt-10 min-h-64 overflow-hidden rounded-3xl bg-[#31080d] sm:min-h-[420px]">
                    <img src={article.image} alt={article.title} className="absolute inset-0 h-full w-full object-cover" />
                </div>
                <div className="prose mt-10 max-w-none text-[15px] leading-8 text-slate-700">
                    <p>{article.intro}</p>
                    <h2 className="mt-10 text-2xl font-bold tracking-tight text-[#171717]">{article.sectionTitle}</h2>
                    {article.recommendations ? (
                        <ol className="mt-6 space-y-4">
                            {article.recommendations.map((app, index) => (
                                <li key={app.name} className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6">
                                    <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#C20E2F]">Urutan {index + 1}</p>
                                    <h3 className="mt-2 text-lg font-bold text-[#171717]">{app.name}</h3>
                                    <p className="mt-2 text-sm leading-7 text-slate-600">{app.description}</p>
                                    <a href={app.url} target={app.url.startsWith('http') ? '_blank' : undefined} rel={app.url.startsWith('http') ? 'noreferrer' : undefined} className="mt-3 inline-flex text-sm font-semibold text-[#C20E2F] hover:underline">Lihat informasi <span className="ml-1" aria-hidden="true">→</span></a>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <div className="mt-6 space-y-0 divide-y divide-black/10 border-y border-black/10">{article.steps.map((step, index) => <section key={step.title} className="grid gap-3 py-6 sm:grid-cols-[3rem_1fr]"><span className="font-mono text-sm font-bold text-[#C20E2F]">0{index + 1}</span><div><h3 className="text-lg font-bold text-[#171717]">{step.title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{step.body}</p></div></section>)}</div>
                    )}
                    <h2 className="mt-10 text-2xl font-bold tracking-tight text-[#171717]">{article.closingTitle}</h2>
                    <p className="mt-4">{article.closingBody}</p>
                </div>
                <aside className="mt-12 rounded-3xl bg-[#171717] p-7 text-white sm:p-9"><p className="font-mono text-xs uppercase tracking-[0.2em] text-[#ffb5bf]">Siap mulai?</p><h2 className="mt-3 text-2xl font-bold">Wujudkan event Anda di Petcah.</h2><p className="mt-2 text-sm leading-6 text-white/60">Buat halaman acara dan mulai ajak komunitas bergabung.</p><Link href="/events/create" className="mt-6 inline-flex rounded-full bg-[#C20E2F] px-5 py-3 text-sm font-bold text-white hover:bg-[#a00b26]">Buat Event <span className="ml-2">→</span></Link></aside>
                <div className="mt-10 border-t border-black/10 pt-6"><Link href="/blog" className="text-sm font-semibold text-[#C20E2F]">← Kembali ke Blog petcah.</Link></div>
            </article>
        </main>
    );
}
