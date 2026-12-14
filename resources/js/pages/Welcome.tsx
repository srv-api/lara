import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { formatDateTime, formatIDR } from '../lib/petcah';

type EventCard = {
    id: number; slug: string; title: string; description?: string | null; category: string;
    event_type: string; banner_url?: string | null; starts_at: string; city?: string | null;
    venue_name?: string | null; location?: string | null; price: number;
    min_zone_price: number; max_zone_price: number; zones_count: number;
};
type PageProps = { events: EventCard[]; categories: string[]; locale?: string; auth?: { user?: { id: number; name: string } | null } };
type SearchSuggestion = { slug: string; title: string; category: string; starts_at: string; city?: string | null; venue_name?: string | null; banner_url?: string | null };

const FEATURED_CITIES = [
    { name: 'Jakarta', landmark: 'Monumen Nasional (Monas)', image: '/cities/jakarta.jpg' },
    { name: 'Bandung', landmark: 'Gedung Sate', image: '/cities/bandung.jpg' },
    { name: 'Yogyakarta', landmark: 'Tugu Yogyakarta', image: '/cities/yogyakarta.jpg' },
    { name: 'Surabaya', landmark: 'Patung Sura & Baya', image: '/cities/surabaya.jpg' },
    { name: 'Bali', landmark: 'Pura Ulun Danu Beratan', image: '/cities/bali.jpg' },
    { name: 'Medan', landmark: 'Istana Maimun', image: '/cities/medan.jpg' },
    { name: 'Makassar', landmark: 'Pantai Losari & Phinisi', image: '/cities/makassar.jpg' },
] as const;

const PROMO_BANNERS = [
    {
        src: '/banners/promo-1.svg',
        alt: 'Bikin Event Gratis - Atur Acara Kamu di petcah.com',
        href: '/events/create',
        tone: 'light',
    },
    {
        src: '/banners/promo-2.svg',
        alt: 'Beli Tiket Event Petcah - Bikin Event Gratis',
        href: '#events',
        tone: 'cream',
    },
    {
        src: '/banners/promo-3.svg',
        alt: 'Event Lari dan Fun Run - Nomor BIB Otomatis dan Jersey',
        href: '/events/create',
        tone: 'light',
    },
    {
        src: '/banners/promo-4.svg',
        alt: 'Workshop, Seminar, dan Komunitas - Atur Zona Kursi dan Kode Promo',
        href: '/events/create',
        tone: 'light',
    },
    {
        src: '/banners/promo-5.svg',
        alt: 'Kelola Event Lebih Mudah dengan Analitik dan Check-in QR',
        href: '/dashboard',
        tone: 'light',
    },
] as const;

export default function Welcome({ events }: { events: EventCard[] }) {
    const { props } = usePage<PageProps>();
    const locale = props.locale ?? 'id';
    const english = locale === 'en';
    const user = props.auth?.user;
    const [category, setCategory] = useState('all');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [slide, setSlide] = useState(0);
    const [promoSlide, setPromoSlide] = useState(0);
    const [promoPaused, setPromoPaused] = useState(false);
    const [selectedCity, setSelectedCity] = useState('');
    const [search, setSearch] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchLoading, setSearchLoading] = useState(false);
    const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
    const [categoryOpen, setCategoryOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    useEffect(() => {
        const term = search.trim();
        if (term.length < 2) {
            setSuggestions([]);
            setSearchLoading(false);
            return;
        }

        const controller = new AbortController();
        setSearchLoading(true);
        const timeout = window.setTimeout(async () => {
            const params = new URLSearchParams({ search: term, category });
            try {
                const response = await fetch(`/events/search-suggestions?${params}`, {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                if (!response.ok) throw new Error('Event search failed');
                setSuggestions((await response.json()) as SearchSuggestion[]);
            } catch {
                if (!controller.signal.aborted) setSuggestions([]);
            } finally {
                if (!controller.signal.aborted) setSearchLoading(false);
            }
        }, 300);

        return () => {
            window.clearTimeout(timeout);
            controller.abort();
        };
    }, [search, category]);
    const copy = english ? {
        pill: 'EVENT TICKETING · EVENT MANAGEMENT', title: <>Run your event from <span className="hero-highlight">first ticket to final check-in</span></>,
        desc: 'Create online, offline, or hybrid events. Set ticket tiers and capacity, collect registrations, scan e-tickets at the door, and track sales from one organizer dashboard.',
        claim: 'Claim username', claimPrompt: 'Also reserve your Creator username:', chips: ['Ticket tiers & capacity', 'E-ticket & QR check-in', 'Sales & attendee reports'], proof: 'Event page, ticket sales, and check-in in one organizer workspace',
        stats: [['Event Ticketing', 'Publish event pages with ticket categories, prices, and capacity.'], ['Attendees & Sales', 'Manage registrations, check-in, and revenue from one dashboard.'], ['Creator Tools', 'Keep your petcah username, links, and stream tools alongside events.']],
        featureTitle: 'Everything organizers need to run a great event', featureDesc: 'Promote your event, manage ticket sales, and welcome attendees with tools built for the whole event journey.',
        feat: [['Custom Creator', 'Create a petcah.com/username page with themes, button styles, social links, and digital products.'], ['OBS Stream Overlay', 'Connect a private overlay URL to OBS Studio for QR tips, stream goals, and live donation alerts.'], ['Event Forms & E-Tickets', 'Publish online, offline, or hybrid events with ticket prices, capacity, and automatic e-ticket codes.'], ['QRIS & E-Wallet Tips', 'Accept audience support via QRIS, GoPay, OVO, and Dana with automatic on-screen alerts.'], ['Attendees & Revenue', 'Track event registrations, export attendees to CSV, and monitor ticket revenue.'], ['Unified Creator Dashboard', 'Manage links, stream tips, event income, and payout accounts from one place.']],
        why: 'For organizers', advTitle: 'From ticket launch to event day, stay in control', advDesc: 'Plan ticket tiers, follow registrations, and run check-in with a clear view of your event.',
        adv: [['Set up ticket sales', 'Create online, offline, or hybrid event pages with ticket tiers, prices, and capacity.'], ['Know your attendee list', 'Track confirmed registrations, check tickets in, and export attendee data when needed.'], ['See sales at a glance', 'Keep ticket revenue and event activity together in your organizer dashboard.'], ['Keep your Creator presence', 'Claim a petcah username and keep your links and stream tools in the same account.']],
        faqTitle: 'Frequently Asked Questions', faqDesc: 'Quick answers for event organizers using petcah.',
        faq: [['How do I create an event?', 'Create an event page, add its schedule and location, set ticket categories and capacity, then publish and share the event link.'], ['How do ticketing and check-in work?', 'Attendees register online and receive e-tickets. Organizers can manage the attendee list and check tickets in on event day.'], ['Can I run online, offline, or hybrid events?', 'Yes. Set your event type and add the venue or streaming details that attendees need.'], ['Can I still claim a Creator username?', 'Yes. Claim your petcah username on this page and manage it alongside your event tools.'], ['Is petcah free?', 'You can create a petcah account and start setting up your event. Payment and other terms are shown in your organizer dashboard.']],
        register: 'Get Started', overlays: 'Stream Overlay', events: 'Explore upcoming events', eventDesc: 'Find an event to attend, or create a page for your next event.', createEvent: '+ Create Event & Tickets', all: 'All', online: 'Online Event', from: 'Starts from', free: 'Free', empty: 'No events are available yet. Be the first to host one!', footer: '© 2026 petcah · Event ticketing and creator tools',
    } : {
        pill: 'TIKET EVENT · MANAJEMEN ACARA', title: <>Kelola event dari <span className="hero-highlight">penjualan tiket sampai check-in</span></>,
        desc: 'Buat event online, offline, atau hybrid. Atur kategori dan kuota tiket, terima pendaftaran, scan e-tiket saat acara, dan pantau penjualan dari satu dashboard penyelenggara.',
        claim: 'Klaim username', claimPrompt: 'Sekalian amankan username Creator Anda:', chips: ['Kategori tiket & kuota', 'E-tiket & check-in QR', 'Data peserta & penjualan'], proof: 'Halaman event, penjualan tiket, dan check-in dalam satu dashboard',
        stats: [['Ticketing Event', 'Terbitkan halaman event dengan kategori, harga, dan kuota tiket.'], ['Peserta & Penjualan', 'Kelola pendaftaran, check-in, dan omzet dari satu dashboard.'], ['Fitur Creator', 'Username petcah, tautan, dan tools stream tetap tersedia.']],
        featureTitle: 'Semua yang dibutuhkan penyelenggara event', featureDesc: 'Promosikan acara, kelola penjualan tiket, dan sambut peserta dengan alur yang tertata.',
        feat: [['Creator Kustom', 'Buat halaman petcah.com/username dengan tema, bentuk tombol, tautan sosial media, dan katalog produk digital.'], ['OBS Stream Overlay', 'Hubungkan URL overlay pribadi ke OBS Studio untuk menampilkan QR tipping, target stream, dan alert donasi secara live.'], ['Form Event & E-Tiket', 'Publikasikan event online, offline, atau hybrid lengkap dengan harga tiket, kuota, dan kode e-tiket otomatis.'], ['Tip Stream QRIS & E-Wallet', 'Terima dukungan melalui QRIS, GoPay, OVO, dan Dana dengan notifikasi otomatis di layar stream.'], ['Daftar Peserta & Pendapatan', 'Pantau pendaftar real-time, ekspor daftar peserta ke CSV, dan cek pendapatan tiket.'], ['Dashboard Kreator Terpadu', 'Kelola tautan Creator, riwayat tip stream, pemasukan tiket, dan rekening pencairan.']],
        why: 'Untuk penyelenggara', advTitle: 'Dari tiket dibuka sampai hari acara, tetap terkendali', advDesc: 'Atur kategori tiket, pantau pendaftar, dan jalankan check-in dari satu tempat.',
        adv: [['Buka penjualan tiket', 'Buat halaman event online, offline, atau hybrid lengkap dengan kategori, harga, dan kuota.'], ['Pantau daftar peserta', 'Lihat pendaftaran terkonfirmasi, lakukan check-in, dan ekspor data peserta.'], ['Cek penjualan dengan cepat', 'Pantau omzet tiket dan aktivitas event dari dashboard penyelenggara.'], ['Username Creator tetap tersedia', 'Klaim username petcah dan kelola tautan serta tools stream dalam akun yang sama.']],
        faqTitle: 'Pertanyaan yang sering diajukan', faqDesc: 'Jawaban ringkas untuk penyelenggara event di petcah.',
        faq: [['Bagaimana cara membuat event?', 'Buat halaman event, isi jadwal dan lokasi, atur kategori serta kuota tiket, lalu publikasikan dan bagikan tautannya.'], ['Bagaimana ticketing dan check-in bekerja?', 'Peserta mendaftar online dan menerima e-tiket. Penyelenggara dapat mengelola daftar peserta dan memeriksa tiket saat hari acara.'], ['Bisa untuk event online, offline, atau hybrid?', 'Bisa. Pilih jenis acara dan lengkapi lokasi atau informasi streaming untuk peserta.'], ['Apakah saya tetap bisa klaim username Creator?', 'Bisa. Klaim username petcah di halaman ini dan kelola bersama fitur event.'], ['Apakah petcah gratis?', 'Anda dapat membuat akun petcah dan mulai menyiapkan event. Ketentuan pembayaran dan fitur lainnya ditampilkan di dashboard penyelenggara.']],
        register: 'Mulai Sekarang', overlays: 'Stream Overlay', events: 'Jelajahi event mendatang', eventDesc: 'Cari acara untuk dihadiri atau buat halaman untuk event Anda berikutnya.', createEvent: '+ Buat Event & Tiket', all: 'Semua', online: 'Event Online', from: 'Mulai dari', free: 'Gratis', empty: 'Belum ada event. Jadilah penyelenggara pertama!', footer: '© 2026 petcah · Ticketing event dan tools Creator',
    };
    useEffect(() => {
        if (promoPaused) return;
        const timer = window.setInterval(() => {
            setPromoSlide((current) => (current + 1) % PROMO_BANNERS.length);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [promoPaused]);

    const categories = props.categories;
    const filtered = events.filter((event) => category === 'all' || event.category === category);
    const trendingEvents = events.slice(0, 4);
    const forYouEvents = filtered.filter((event) => {
        if (!selectedCity) return true;
        const city = event.city?.trim().toLowerCase() ?? '';
        const target = selectedCity.toLowerCase();
        return city === target || (target === 'bali' && city === 'denpasar');
    });
    const activeEvent = filtered.length ? filtered[slide % filtered.length] : undefined;

    return <div className="landing-page">
        <Head title="petcah - Event Ticketing & Organizer Tools"><meta name="description" content={copy.desc} /><meta property="og:title" content="petcah - Event Ticketing & Organizer Tools" /><meta property="og:description" content={copy.desc} /><meta property="og:type" content="website" /></Head>
        <header className="navbar"><div className={`nav-inner ${mobileMenuOpen ? 'mobile-open' : ''}`}><Link href="/" className="logo"><img src="/logo.png" alt="petcah" /><span>Petcah!!</span></Link><button type="button" className="mobile-menu-button" aria-expanded={mobileMenuOpen} aria-label={mobileMenuOpen ? (english ? 'Close navigation' : 'Tutup navigasi') : (english ? 'Open navigation' : 'Buka navigasi')} onClick={() => setMobileMenuOpen((open) => !open)}><span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span></button><div className="nav-category-picker"><button className="nav-category-trigger" type="button" onClick={() => setCategoryOpen(true)} aria-haspopup="dialog">{category === 'all' ? (english ? 'categories' : 'kategori') : category}</button>{categoryOpen && <div className="category-fullscreen" role="region" aria-label={english ? 'Choose event category' : 'Pilih kategori event'}><div className="category-fullscreen-head"><div><h2>{english ? 'Event Categories' : 'Kategori Event'}</h2></div><button type="button" aria-label={english ? 'Close' : 'Tutup'} onClick={() => setCategoryOpen(false)}>×</button></div><div className="category-fullscreen-grid"><button type="button" className={category === 'all' ? 'active' : ''} onClick={() => { setCategory('all'); setSlide(0); setCategoryOpen(false); }}>{english ? 'All events' : 'Semua event'}</button>{categories.map((item) => <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => { setCategory(item); setSlide(0); setCategoryOpen(false); }}>{item}<span>→</span></button>)}</div></div>}</div><div className="nav-search"><label className="nav-search-field"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onBlur={(event) => { const container = event.currentTarget.closest('.nav-search'); if (!container?.contains(event.relatedTarget as Node | null)) { setSearchOpen(false); } }} placeholder={english ? 'Search events' : 'Cari event'} role="combobox" aria-autocomplete="list" aria-expanded={searchOpen && search.trim().length >= 2} aria-controls="event-search-suggestions" autoComplete="off" /></label>{searchOpen && search.trim().length >= 2 && <div className="event-search-suggestions" id="event-search-suggestions" role="listbox" onMouseDown={(event) => event.preventDefault()}>{searchLoading ? <p className="event-search-status">{english ? 'Searching events…' : 'Mencari event…'}</p> : suggestions.length ? suggestions.map((event) => <Link key={event.slug} href={'/events/' + event.slug} className="event-search-result" role="option" onClick={() => setSearchOpen(false)}>{event.banner_url ? <img src={event.banner_url} alt="" /> : <span className="event-search-result-fallback">{event.title.slice(0, 1).toUpperCase()}</span>}<span className="event-search-result-copy"><strong>{event.title}</strong><span>{event.category} · {event.city || event.venue_name || (english ? 'Location TBA' : 'Lokasi TBA')}</span><span>{formatDateTime(event.starts_at, locale)}</span></span><span className="event-search-result-arrow">→</span></Link>) : <p className="event-search-status">{english ? 'No matching events found.' : 'Event yang cocok belum ditemukan.'}</p>}</div>}</div><div className="nav-actions"><Link href="/events/verify" className="nav-partnership">{english ? 'Verify Event' : 'Verifikasi Event'}</Link>{user ? <Link className="nav-register" href="/dashboard">Dashboard</Link> : <><Link className="nav-register" href="/register">{english ? 'Create an Event' : 'Mulai Buat Event'}</Link><Link className="nav-login" href="/login">{english ? 'Login' : 'Masuk'}</Link></>}<div className={`language-dropdown ${menuOpen ? 'active' : ''}`}><button className="language-toggle" onClick={() => setMenuOpen(!menuOpen)} type="button">{locale.toUpperCase()}</button><div className="language-menu"><a href="/language/en">🇬🇧 English</a><a href="/language/id">🇮🇩 Indonesia</a></div></div></div></div></header>
        <main>
            <section className="event-hero event-hero--slider" id="start" aria-label="Hero Banner Slider" onMouseEnter={() => setPromoPaused(true)} onMouseLeave={() => setPromoPaused(false)}><div className="landing-promo-track" style={{ transform: `translateX(-${promoSlide * 100}%)` }}>{PROMO_BANNERS.map((banner) => <Link key={banner.src} href={banner.href} className={`event-hero-slide landing-promo-banner--${banner.tone}`}><img src={banner.src} alt={banner.alt} className="landing-promo-fg" /></Link>)}</div><button type="button" className="landing-promo-nav landing-promo-nav--prev" aria-label="Slide sebelumnya" onClick={() => setPromoSlide((promoSlide - 1 + PROMO_BANNERS.length) % PROMO_BANNERS.length)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg></button><button type="button" className="landing-promo-nav landing-promo-nav--next" aria-label="Slide berikutnya" onClick={() => setPromoSlide((promoSlide + 1) % PROMO_BANNERS.length)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg></button><div className="landing-promo-dots">{PROMO_BANNERS.map((banner, idx) => <button key={banner.src} type="button" aria-label={`Slide ${idx + 1}`} className={`landing-promo-dot ${promoSlide === idx ? 'active' : ''}`} onClick={() => setPromoSlide(idx)} />)}</div></section>
            <section className="section" id="trending-events"><div className="container"><div className="section-heading"><h2>{english ? 'Trending Now' : 'Lagi Trending'}</h2></div><div className="landing-events-grid">{trendingEvents.map((event) => <a key={event.id} className="landing-event-card" href={`/events/${event.slug}`}><div className="landing-event-banner">{event.banner_url ? <img src={event.banner_url} alt={event.title} /> : <div className="landing-event-banner-fallback">{event.title.slice(0, 2).toUpperCase()}</div>}</div><h3 className="landing-event-title">{event.title}</h3><p className="landing-event-tagline">{event.description ?? ''}</p><div className="landing-event-meta"><span>{formatDateTime(event.starts_at, locale)}</span><span>{event.city || event.venue_name || event.location || 'Lokasi TBA'}</span></div></a>)}</div></div></section>
            <section className="section" id="browse-cities"><div className="container"><div className="section-heading"><h2>{english ? 'Explore Cities' : 'Jelajah Kota'}</h2></div><div className="landing-cities-grid">{FEATURED_CITIES.map((city) => { const isActive = selectedCity === city.name; const count = events.filter((event) => { const c = event.city?.trim().toLowerCase() ?? ''; const target = city.name.toLowerCase(); return c === target || (target === 'bali' && c === 'denpasar'); }).length; return <button type="button" key={city.name} className={`landing-city-card ${isActive ? 'active' : ''}`} onClick={() => setSelectedCity(isActive ? '' : city.name)}><img src={city.image} alt={`${city.name} - ${city.landmark}`} loading="lazy" /><div className="landing-city-overlay"><span className="landing-city-landmark">{city.landmark}</span><strong className="landing-city-name">{city.name}</strong>{count > 0 && <span className="landing-city-count">{count} event</span>}</div></button>; })}</div>{selectedCity && <div className="landing-city-reset"><button type="button" className="landing-event-badge active" onClick={() => setSelectedCity('')}>{english ? `Showing: ${selectedCity} · Show all cities ×` : `Filter: ${selectedCity} · Tampilkan semua kota ×`}</button></div>}</div></section>
            <section className="section" id="events"><div className="container"><div className="section-heading" style={{ textAlign: 'center', marginLeft: 'auto', marginRight: 'auto' }}><h2>{english ? 'Events For You' : 'Event Untukmu'}</h2><p>{copy.eventDesc}</p></div>{categories.length > 1 && <div className="landing-event-filters">{['all', ...categories].map((cat) => <button key={cat} type="button" className={`landing-event-badge ${category === cat ? 'active' : ''}`} onClick={() => setCategory(cat)}>{cat === 'all' ? copy.all : cat}</button>)}</div>}{forYouEvents.length > 0 && <div className="landing-events-grid">{forYouEvents.map((event) => <a key={event.id} className="landing-event-card" href={`/events/${event.slug}`}><div className="landing-event-banner">{event.banner_url ? <img src={event.banner_url} alt={event.title} /> : <div className="landing-event-banner-fallback">{event.title.slice(0, 2).toUpperCase()}</div>}</div><h3 className="landing-event-title">{event.title}</h3><p className="landing-event-tagline">{event.description ?? ''}</p><div className="landing-event-meta"><span>{formatDateTime(event.starts_at, locale)}</span><span>{event.event_type === 'online' ? `🌐 ${copy.online}` : `📍 ${event.venue_name || event.city || event.location || 'Lokasi TBA'}`}</span><span className="landing-event-price">{event.price <= 0 && event.min_zone_price <= 0 ? <strong>{copy.free}</strong> : <>{copy.from} <strong>{formatIDR(event.zones_count ? event.min_zone_price : event.price)}</strong></>}</span></div></a>)}</div>}{forYouEvents.length === 0 && <p className="landing-events-empty">{copy.empty}</p>}<div className="landing-events-cta"><Link href="/events/create" className="button-primary">{copy.createEvent}</Link></div></div></section>
            <section className="section faq-section" id="faq"><div className="container"><div className="section-heading" style={{ textAlign: 'center', marginLeft: 'auto', marginRight: 'auto' }}><span className="section-label">FAQ</span><h2>{copy.faqTitle}</h2><p>{copy.faqDesc}</p></div><div className="faq-list">{copy.faq.map(([q, a], i) => <details className="faq-item" key={q} open={i === 0}><summary className="faq-question"><span>{q}</span><span className="faq-icon" aria-hidden="true">+</span></summary><div className="faq-answer"><p>{a}</p></div></details>)}</div><section className="section landing-blog-section" id="blog"><div className="container"><div className="section-heading"><h2>Blog petcah</h2><p>{english ? 'Guides and ideas to help you create better events and communities.' : 'Panduan dan ide untuk membuat event dan komunitas lebih hidup.'}</p></div><div className="landing-blog-list"><Link href="/blog/cara-mudah-buat-event-di-petcah-com" className="landing-blog-card"><img src="/blog/cara-mudah-buat-event-petcah.png" alt="Suasana konser dengan penonton mengangkat tangan" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Event guide' : 'Panduan event'}</span><p className="landing-blog-meta">12 Desember 2026 · 4 menit baca</p><h3>{english ? 'How to Create an Event on Petcah.com' : 'Cara Mudah Buat Event di Petcah.com'}</h3><p>{english ? 'Have an idea for a concert, workshop, or meetup? Create an event page, set up tickets, and share it with your community in a few steps.' : 'Punya ide konser, workshop, atau meetup? Buat halaman event, atur tiket, lalu bagikan ke komunitas dalam beberapa langkah.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/tips-sukses-mengelola-event-lari-dan-fun-run" className="landing-blog-card"><img src="/cities/jakarta.jpg" alt="Tips sukses mengelola event lari dan fun run" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Running guide' : 'Panduan running'}</span><p className="landing-blog-meta">14 Desember 2026 · 5 menit baca</p><h3>{english ? 'Tips for Running & Fun Run Events' : 'Tips Sukses Mengelola Event Lari & Fun Run'}</h3><p>{english ? 'Set up 5K to 21K race categories, automatic BIB numbering, and jersey sizing smoothly.' : 'Atur kategori jarak 5K–21K, nomor BIB otomatis, hingga ukuran jersey peserta tanpa ribet.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/strategi-check-in-cepat-tanpa-antrean-panjang" className="landing-blog-card"><img src="/cities/bandung.jpg" alt="Strategi check-in cepat tanpa antrean panjang" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Operations' : 'Operasional event'}</span><p className="landing-blog-meta">14 Desember 2026 · 4 menit baca</p><h3>{english ? 'Fast QR Check-in Without Long Queues' : 'Strategi Check-in Cepat Tanpa Antrean Panjang'}</h3><p>{english ? 'Use QR check-in station, dedicated team roles, and separate zone lanes at the venue gate.' : 'Optimalkan mesin check-in QR, peran tim panitia, dan pemisahan jalur di gerbang masuk.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link></div></div></section></div><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: copy.faq.map(([name, answer]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: answer } })) }) }} /></section>
        </main><footer className="footer"><div className="container"><div className="footer-socials"><a href="https://www.instagram.com/petcahcom" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.tiktok.com/@petcahcom" target="_blank" rel="noreferrer">TikTok</a><a href="https://www.youtube.com/@petcahcom" target="_blank" rel="noreferrer">YouTube</a><a href="https://bsky.app/profile/petcah.bsky.social" target="_blank" rel="noreferrer">Bluesky</a></div><div className="footer-inner"><Link href="/" className="footer-brand"><img src="/logo.png" alt="petcah" />petcah</Link><div className="footer-center"><p className="footer-copy">{copy.footer}</p><div className="footer-links"><Link href="/overlays">{copy.overlays}</Link><span>·</span><Link href="/policy">{english ? 'Privacy' : 'Kebijakan'}</Link><span>·</span><Link href="/terms">{english ? 'Terms' : 'Ketentuan'}</Link><span>·</span><Link href="/refund">Refund</Link></div></div><div className="language-dropdown"><button className="language-toggle" onClick={() => setMenuOpen(!menuOpen)} type="button">{english ? '🇬🇧 EN' : '🇮🇩 ID'}</button><div className="language-menu"><a href="/language/en">🇬🇧 English</a><a href="/language/id">🇮🇩 Indonesia</a></div></div></div></div></footer>
    </div>;
}
