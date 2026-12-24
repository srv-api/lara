import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { formatDateTime, formatIDR } from '../lib/petcah';

type EventCard = {
    id: string; public_code: string; slug: string; title: string; description?: string | null; category: string;
    event_type: string; banner_url?: string | null; starts_at: string; city?: string | null;
    venue_name?: string | null; location?: string | null; price: number;
    min_zone_price: number; max_zone_price: number; zones_count: number;
};
type PageProps = { events: EventCard[]; categories: string[]; locale?: string; auth?: { user?: { id: string; name: string } | null } };
type SearchSuggestion = { public_code: string; slug: string; title: string; category: string; starts_at: string; city?: string | null; venue_name?: string | null; banner_url?: string | null };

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

const CURATED_CATEGORIES = [
    'Musik',
    'Olahraga & Kebugaran',
    'Komedi & Pertunjukan',
    'Makanan & Minuman',
    'Fashion & Kecantikan',
    'Bisnis & Keuangan',
    'Aktivitas Sekolah & Kampus',
    'Hobi & Gaya Hidup',
    'Keluarga & Anak',
    'Media & Hiburan',
    'Otomotif',
] as const;

function CategoryIcon({ name, size = 16 }: { name: string; size?: number }) {
    const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.75,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        'aria-hidden': true as const,
        style: { flexShrink: 0 },
    };

    switch (name) {
        case 'Musik':
            // Vinyl record & tonearm
            return (
                <svg {...common}>
                    <circle cx="10.5" cy="12" r="7.5" />
                    <circle cx="10.5" cy="12" r="2.2" />
                    <path d="M19 5v6.5l-3.5 3.5" />
                    <circle cx="19" cy="5" r="1.2" />
                </svg>
            );
        case 'Olahraga & Kebugaran':
            // Stopwatch / race timer
            return (
                <svg {...common}>
                    <circle cx="12" cy="13.5" r="7.5" />
                    <path d="M10 3h4M12 3v3M12 13.5l3.2-3.2M18.5 7.5l1.3-1.3" />
                </svg>
            );
        case 'Komedi & Pertunjukan':
            // Stage spotlight & curtain beam
            return (
                <svg {...common}>
                    <path d="M6 4h12l-2 4H8L6 4Z" />
                    <path d="M8 8l-4 12h16L16 8" />
                    <path d="M12 12v4M10 14h4" />
                </svg>
            );
        case 'Makanan & Minuman':
            // Serving cloche dome
            return (
                <svg {...common}>
                    <path d="M12 5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z" />
                    <path d="M4.5 16.5a7.5 7.5 0 0 1 15 0" />
                    <path d="M3 16.5h18M5 19.5h14" />
                </svg>
            );
        case 'Fashion & Kecantikan':
            // Faceted gem / couture diamond
            return (
                <svg {...common}>
                    <path d="M6.5 4.5h11l3.5 5-9 10.5-9-10.5 3.5-5Z" />
                    <path d="M3 9.5h18M9 4.5l3 5 3-5M12 9.5V20" />
                </svg>
            );
        case 'Bisnis & Keuangan':
            // Ascending bar & trendline
            return (
                <svg {...common}>
                    <path d="M4 20h16" />
                    <rect x="5" y="13" width="3" height="7" rx="0.8" />
                    <rect x="10.5" y="10" width="3" height="10" rx="0.8" />
                    <rect x="16" y="6" width="3" height="14" rx="0.8" />
                    <path d="M4.5 9.5l5-3.5 4 2 5.5-4.5" />
                </svg>
            );
        case 'Aktivitas Sekolah & Kampus':
            // Mortarboard / academic cap
            return (
                <svg {...common}>
                    <path d="M12 4L2.5 9 12 14l9.5-5L12 4Z" />
                    <path d="M6.5 11.2v4.6c0 1.8 2.5 3.2 5.5 3.2s5.5-1.4 5.5-3.2v-4.6" />
                    <path d="M21.5 9v6" />
                </svg>
            );
        case 'Hobi & Gaya Hidup':
            // Aperture / shutter blades
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M14.3 8l4.2 7.2M9.7 8h8.4M7.4 12l4.2-7.2M9.7 16L5.5 8.8M14.3 16H5.9M16.6 12l-4.2 7.2" />
                </svg>
            );
        case 'Keluarga & Anak':
            // Nested home & heart-roof
            return (
                <svg {...common}>
                    <path d="M3.5 10.5L12 3.5l8.5 7" />
                    <path d="M5.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.5" />
                    <path d="M12 16.2s-2.8-1.7-2.8-3.5a1.6 1.6 0 0 1 2.8-1 1.6 1.6 0 0 1 2.8 1c0 1.8-2.8 3.5-2.8 3.5Z" />
                </svg>
            );
        case 'Media & Hiburan':
            // Film clapperboard
            return (
                <svg {...common}>
                    <rect x="3.5" y="9" width="17" height="11" rx="2" />
                    <path d="M3.5 9l16-4.5 1 3.5-17 1Z" />
                    <path d="M8 7.7l1.8-2.8M13.5 6.1l1.8-2.8" />
                </svg>
            );
        case 'Otomotif':
            // Speedometer / tachometer gauge
            return (
                <svg {...common}>
                    <path d="M4.5 16.5a8.5 8.5 0 1 1 15 0" />
                    <path d="M12 13l4.2-4.2" />
                    <circle cx="12" cy="13.5" r="1.5" />
                    <path d="M6.5 16.5h11" />
                </svg>
            );
        default:
            return (
                <svg {...common}>
                    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
                    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
                    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
                    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
                </svg>
            );
    }
}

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
        stats: [['Event Ticketing', 'Publish event pages with ticket categories, prices, and capacity.'], ['Attendees & Sales', 'Manage registrations, check-in, and revenue from one dashboard.'], ['Creator Tools', 'Keep your petcah username and links alongside your events.']],
        featureTitle: 'Everything organizers need to run a great event', featureDesc: 'Promote your event, manage ticket sales, and welcome attendees with tools built for the whole event journey.',
        feat: [['Custom Creator', 'Create a petcah.com/username page with themes, button styles, social links, and digital products.'], ['Event Forms & E-Tickets', 'Publish online, offline, or hybrid events with ticket prices, capacity, and automatic e-ticket codes.'], ['Attendees & Revenue', 'Track event registrations, export attendees to CSV, and monitor ticket revenue.'], ['Unified Creator Dashboard', 'Manage links, event income, and payout accounts from one place.']],
        why: 'For organizers', advTitle: 'From ticket launch to event day, stay in control', advDesc: 'Plan ticket tiers, follow registrations, and run check-in with a clear view of your event.',
        adv: [['Set up ticket sales', 'Create online, offline, or hybrid event pages with ticket tiers, prices, and capacity.'], ['Know your attendee list', 'Track confirmed registrations, check tickets in, and export attendee data when needed.'], ['See sales at a glance', 'Keep ticket revenue and event activity together in your organizer dashboard.'], ['Keep your Creator presence', 'Claim a petcah username and manage your links in the same account.']],
        faqTitle: 'Frequently Asked Questions', faqDesc: 'Quick answers for event organizers using petcah.',
        faq: [['How do I create an event?', 'Create an event page, add its schedule and location, set ticket categories and capacity, then publish and share the event link.'], ['How do ticketing and check-in work?', 'Attendees register online and receive e-tickets. Organizers can manage the attendee list and check tickets in on event day.'], ['Can I run online, offline, or hybrid events?', 'Yes. Set your event type and add the venue or access details attendees need.'], ['Can I still claim a Creator username?', 'Yes. Claim your petcah username on this page and manage it alongside your event tools.'], ['Is petcah free?', 'You can create a petcah account and start setting up your event. Payment and other terms are shown in your organizer dashboard.']],
        register: 'Get Started', events: 'Explore upcoming events', eventDesc: 'Find an event to attend, or create a page for your next event.', createEvent: '+ Create Event & Tickets', all: 'All', online: 'Online Event', from: 'Starts from', free: 'Free', empty: 'No events are available yet. Be the first to host one!', footer: '© 2026 PT Petcah Bersama Technology · Event ticketing and creator tools',
    } : {
        pill: 'TIKET EVENT · MANAJEMEN ACARA', title: <>Kelola event dari <span className="hero-highlight">penjualan tiket sampai check-in</span></>,
        desc: 'Buat event online, offline, atau hybrid. Atur kategori dan kuota tiket, terima pendaftaran, scan e-tiket saat acara, dan pantau penjualan dari satu dashboard penyelenggara.',
        claim: 'Klaim username', claimPrompt: 'Sekalian amankan username Creator Anda:', chips: ['Kategori tiket & kuota', 'E-tiket & check-in QR', 'Data peserta & penjualan'], proof: 'Halaman event, penjualan tiket, dan check-in dalam satu dashboard',
        stats: [['Ticketing Event', 'Terbitkan halaman event dengan kategori, harga, dan kuota tiket.'], ['Peserta & Penjualan', 'Kelola pendaftaran, check-in, dan omzet dari satu dashboard.'], ['Fitur Creator', 'Username petcah dan tautan tetap tersedia untuk mendukung promosi event.']],
        featureTitle: 'Semua yang dibutuhkan penyelenggara event', featureDesc: 'Promosikan acara, kelola penjualan tiket, dan sambut peserta dengan alur yang tertata.',
        feat: [['Creator Kustom', 'Buat halaman petcah.com/username dengan tema, bentuk tombol, tautan sosial media, dan katalog produk digital.'], ['Form Event & E-Tiket', 'Publikasikan event online, offline, atau hybrid lengkap dengan harga tiket, kuota, dan kode e-tiket otomatis.'], ['Daftar Peserta & Pendapatan', 'Pantau pendaftar real-time, ekspor daftar peserta ke CSV, dan cek pendapatan tiket.'], ['Dashboard Kreator Terpadu', 'Kelola tautan, pemasukan tiket, dan rekening pencairan.']],
        why: 'Untuk penyelenggara', advTitle: 'Dari tiket dibuka sampai hari acara, tetap terkendali', advDesc: 'Atur kategori tiket, pantau pendaftar, dan jalankan check-in dari satu tempat.',
        adv: [['Buka penjualan tiket', 'Buat halaman event online, offline, atau hybrid lengkap dengan kategori, harga, dan kuota.'], ['Pantau daftar peserta', 'Lihat pendaftaran terkonfirmasi, lakukan check-in, dan ekspor data peserta.'], ['Cek penjualan dengan cepat', 'Pantau omzet tiket dan aktivitas event dari dashboard penyelenggara.'], ['Username Creator tetap tersedia', 'Klaim username petcah dan kelola tautan promosi dalam akun yang sama.']],
        faqTitle: 'Pertanyaan yang sering diajukan', faqDesc: 'Jawaban ringkas untuk penyelenggara event di petcah.',
        faq: [['Bagaimana cara membuat event?', 'Buat halaman event, isi jadwal dan lokasi, atur kategori serta kuota tiket, lalu publikasikan dan bagikan tautannya.'], ['Bagaimana ticketing dan check-in bekerja?', 'Peserta mendaftar online dan menerima e-tiket. Penyelenggara dapat mengelola daftar peserta dan memeriksa tiket saat hari acara.'], ['Bisa untuk event online, offline, atau hybrid?', 'Bisa. Pilih jenis acara dan lengkapi lokasi atau informasi akses online untuk peserta.'], ['Apakah saya tetap bisa klaim username Creator?', 'Bisa. Klaim username petcah di halaman ini dan kelola bersama fitur event.'], ['Apakah petcah gratis?', 'Anda dapat membuat akun petcah dan mulai menyiapkan event. Ketentuan pembayaran dan fitur lainnya ditampilkan di dashboard penyelenggara.']],
        register: 'Mulai Sekarang', events: 'Jelajahi event mendatang', eventDesc: 'Cari acara untuk dihadiri atau buat halaman untuk event Anda berikutnya.', createEvent: '+ Buat Event & Tiket', all: 'Semua', online: 'Event Online', from: 'Mulai dari', free: 'Gratis', empty: 'Belum ada event. Jadilah penyelenggara pertama!', footer: '© 2026 PT Petcah Bersama Technology · Ticketing event dan tools Creator',
    };
    useEffect(() => {
        if (promoPaused) return;
        const timer = window.setInterval(() => {
            setPromoSlide((current) => (current + 1) % PROMO_BANNERS.length);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [promoPaused]);

    const categories = CURATED_CATEGORIES.filter((item) => props.categories.includes(item));
    const displayCategories = categories.length > 0 ? categories : [...CURATED_CATEGORIES];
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
        <Head title="Petcah - Event Ticketing & Organizer Tools"><meta name="description" content={copy.desc} /><meta property="og:title" content="Petcah - Event Ticketing & Organizer Tools" /><meta property="og:description" content={copy.desc} /><meta property="og:type" content="website" /></Head>
        <header className="navbar"><div className={`nav-inner ${mobileMenuOpen ? 'mobile-open' : ''}`}><Link href="/" className="logo"><img src="/logo.png" alt="petcah" /><span>Petcah!!</span></Link><button type="button" className="mobile-menu-button" aria-expanded={mobileMenuOpen} aria-label={mobileMenuOpen ? (english ? 'Close navigation' : 'Tutup navigasi') : (english ? 'Open navigation' : 'Buka navigasi')} onClick={() => setMobileMenuOpen((open) => !open)}><span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span></button><div className="nav-category-picker"><button className="nav-category-trigger" type="button" onClick={() => setCategoryOpen(true)} aria-haspopup="dialog">{category === 'all' ? (english ? 'categories' : 'kategori') : category}</button>{categoryOpen && <div className="category-fullscreen" role="region" aria-label={english ? 'Choose event category' : 'Pilih kategori event'}><div className="category-fullscreen-head"><div><h2>{english ? 'Event Categories' : 'Kategori Event'}</h2></div><button type="button" aria-label={english ? 'Close' : 'Tutup'} onClick={() => setCategoryOpen(false)}>×</button></div><div className="category-fullscreen-grid"><button type="button" className={category === 'all' ? 'active' : ''} onClick={() => { setCategory('all'); setSlide(0); setCategoryOpen(false); }}>{english ? 'All events' : 'Semua event'}</button>{displayCategories.map((item) => <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => { setCategory(item); setSlide(0); setCategoryOpen(false); }}><CategoryIcon name={item} size={16} />{item}</button>)}</div></div>}</div><div className="nav-search"><label className="nav-search-field"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onBlur={(event) => { const container = event.currentTarget.closest('.nav-search'); if (!container?.contains(event.relatedTarget as Node | null)) { setSearchOpen(false); } }} placeholder={english ? 'Search events' : 'Cari event'} role="combobox" aria-autocomplete="list" aria-expanded={searchOpen && search.trim().length >= 2} aria-controls="event-search-suggestions" autoComplete="off" /></label>{searchOpen && search.trim().length >= 2 && <div className="event-search-suggestions" id="event-search-suggestions" role="listbox" onMouseDown={(event) => event.preventDefault()}>{searchLoading ? <p className="event-search-status">{english ? 'Searching events…' : 'Mencari event…'}</p> : suggestions.length ? suggestions.map((event) => <Link key={event.public_code} href={'/events/' + event.public_code + '/' + event.slug} className="event-search-result" role="option" onClick={() => setSearchOpen(false)}>{event.banner_url ? <img src={event.banner_url} alt="" /> : <span className="event-search-result-fallback">{event.title.slice(0, 1).toUpperCase()}</span>}<span className="event-search-result-copy"><strong>{event.title}</strong><span>{event.category} · {event.city || event.venue_name || (english ? 'Location TBA' : 'Lokasi TBA')}</span><span>{formatDateTime(event.starts_at, locale)}</span></span><span className="event-search-result-arrow">→</span></Link>) : <p className="event-search-status">{english ? 'No matching events found.' : 'Event yang cocok belum ditemukan.'}</p>}</div>}</div><div className="nav-actions"><Link href="/events/verify" className="nav-partnership">{english ? 'Verify Event' : 'Verifikasi Event'}</Link>{user ? <Link className="nav-register" href="/dashboard">Dashboard</Link> : <><Link className="nav-register" href="/register">{english ? 'Create an Event' : 'Mulai Buat Event'}</Link><Link className="nav-login" href="/login">{english ? 'Login' : 'Masuk'}</Link></>}<div className={`language-dropdown ${menuOpen ? 'active' : ''}`}><button className="language-toggle" onClick={() => setMenuOpen(!menuOpen)} type="button">{locale.toUpperCase()}</button><div className="language-menu"><a href="/language/en">🇬🇧 English</a><a href="/language/id">🇮🇩 Indonesia</a></div></div></div></div></header>
        <main>
            <section className="event-hero event-hero--slider" id="start" aria-label="Hero Banner Slider" onMouseEnter={() => setPromoPaused(true)} onMouseLeave={() => setPromoPaused(false)}><div className="landing-promo-track" style={{ transform: `translateX(-${promoSlide * 100}%)` }}>{PROMO_BANNERS.map((banner) => <Link key={banner.src} href={banner.href} className={`event-hero-slide landing-promo-banner--${banner.tone}`}><img src={banner.src} alt={banner.alt} className="landing-promo-fg" /></Link>)}</div><button type="button" className="landing-promo-nav landing-promo-nav--prev" aria-label="Slide sebelumnya" onClick={() => setPromoSlide((promoSlide - 1 + PROMO_BANNERS.length) % PROMO_BANNERS.length)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg></button><button type="button" className="landing-promo-nav landing-promo-nav--next" aria-label="Slide berikutnya" onClick={() => setPromoSlide((promoSlide + 1) % PROMO_BANNERS.length)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg></button><div className="landing-promo-dots">{PROMO_BANNERS.map((banner, idx) => <button key={banner.src} type="button" aria-label={`Slide ${idx + 1}`} className={`landing-promo-dot ${promoSlide === idx ? 'active' : ''}`} onClick={() => setPromoSlide(idx)} />)}</div></section>
            <section className="section" id="trending-events"><div className="container"><div className="section-heading"><h2>{english ? 'Trending Now' : 'Lagi Trending'}</h2></div><div className="landing-events-grid">{trendingEvents.map((event) => <a key={event.id} className="landing-event-card" href={`/events/${event.public_code}/${event.slug}`}><div className="landing-event-banner">{event.banner_url ? <img src={event.banner_url} alt={event.title} /> : <div className="landing-event-banner-fallback">{event.title.slice(0, 2).toUpperCase()}</div>}</div><h3 className="landing-event-title">{event.title}</h3><p className="landing-event-tagline">{event.description ?? ''}</p><div className="landing-event-meta"><span>{formatDateTime(event.starts_at, locale)}</span><span>{event.city || event.venue_name || event.location || 'Lokasi TBA'}</span></div></a>)}</div></div></section>
            <section className="section" id="browse-cities"><div className="container"><div className="section-heading"><h2>{english ? 'Explore Cities' : 'Jelajah Kota'}</h2></div><div className="landing-cities-grid">{FEATURED_CITIES.map((city) => { const isActive = selectedCity === city.name; const count = events.filter((event) => { const c = event.city?.trim().toLowerCase() ?? ''; const target = city.name.toLowerCase(); return c === target || (target === 'bali' && c === 'denpasar'); }).length; return <button type="button" key={city.name} className={`landing-city-card ${isActive ? 'active' : ''}`} onClick={() => setSelectedCity(isActive ? '' : city.name)}><img src={city.image} alt={`${city.name} - ${city.landmark}`} loading="lazy" /><div className="landing-city-overlay"><span className="landing-city-landmark">{city.landmark}</span><strong className="landing-city-name">{city.name}</strong>{count > 0 && <span className="landing-city-count">{count} event</span>}</div></button>; })}</div>{selectedCity && <div className="landing-city-reset"><button type="button" className="landing-event-badge active" onClick={() => setSelectedCity('')}>{english ? `Showing: ${selectedCity} · Show all cities ×` : `Filter: ${selectedCity} · Tampilkan semua kota ×`}</button></div>}</div></section>
            <section className="section" id="events"><div className="container"><div className="section-heading" style={{ textAlign: 'center', marginLeft: 'auto', marginRight: 'auto' }}><h2>{english ? 'Events For You' : 'Event Untukmu'}</h2><p>{copy.eventDesc}</p></div>{displayCategories.length > 0 && <div className="landing-categories-grid">{displayCategories.map((cat) => { const isActive = category === cat; return <button key={cat} type="button" className={`landing-category-card ${isActive ? 'active' : ''}`} onClick={() => setCategory(isActive ? 'all' : cat)}><span className="landing-category-card-icon"><CategoryIcon name={cat} size={18} /></span><span className="landing-category-card-name">{cat}</span></button>; })}</div>}{category !== 'all' && <div className="landing-city-reset"><button type="button" className="landing-event-badge active" onClick={() => setCategory('all')}>{english ? `Category: ${category} · Show all ×` : `Kategori: ${category} · Tampilkan semua ×`}</button></div>}{forYouEvents.length > 0 && <div className="landing-events-grid">{forYouEvents.map((event) => <a key={event.id} className="landing-event-card" href={`/events/${event.public_code}/${event.slug}`}><div className="landing-event-banner">{event.banner_url ? <img src={event.banner_url} alt={event.title} /> : <div className="landing-event-banner-fallback">{event.title.slice(0, 2).toUpperCase()}</div>}</div><h3 className="landing-event-title">{event.title}</h3><p className="landing-event-tagline">{event.description ?? ''}</p><div className="landing-event-meta"><span>{formatDateTime(event.starts_at, locale)}</span><span>{event.event_type === 'online' ? `🌐 ${copy.online}` : `📍 ${event.venue_name || event.city || event.location || 'Lokasi TBA'}`}</span><span className="landing-event-price">{event.price <= 0 && event.min_zone_price <= 0 ? <strong>{copy.free}</strong> : <>{copy.from} <strong>{formatIDR(event.zones_count ? event.min_zone_price : event.price)}</strong></>}</span></div></a>)}</div>}{forYouEvents.length === 0 && <p className="landing-events-empty">{copy.empty}</p>}<div className="landing-events-cta"><Link href="/events/create" className="button-primary">{copy.createEvent}</Link></div></div></section>
            <section className="section faq-section" id="faq"><div className="container"><div className="section-heading" style={{ textAlign: 'center', marginLeft: 'auto', marginRight: 'auto' }}><span className="section-label">FAQ</span><h2>{copy.faqTitle}</h2><p>{copy.faqDesc}</p></div><div className="faq-list">{copy.faq.map(([q, a], i) => <details className="faq-item" key={q} open={i === 0}><summary className="faq-question"><span>{q}</span><span className="faq-icon" aria-hidden="true">+</span></summary><div className="faq-answer"><p>{a}</p></div></details>)}</div><section className="section landing-blog-section" id="blog"><div className="container"><div className="section-heading"><h2>Blog petcah</h2><p>{english ? 'Guides and ideas to help you create better events and communities.' : 'Panduan dan ide untuk membuat event dan komunitas lebih hidup.'}</p></div><div className="landing-blog-list"><Link href="/blog/cara-mudah-buat-event-di-petcah-com" className="landing-blog-card"><img src="/blog-image/cara-mudah-buat-event-petcah.png" alt="Suasana konser dengan penonton mengangkat tangan" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Event guide' : 'Panduan event'}</span><p className="landing-blog-meta">12 Desember 2026 · 4 menit baca</p><h3>{english ? 'How to Create an Event on Petcah.com' : 'Cara Mudah Buat Event di Petcah.com'}</h3><p>{english ? 'Have an idea for a concert, workshop, or meetup? Create an event page, set up tickets, and share it with your community in a few steps.' : 'Punya ide konser, workshop, atau meetup? Buat halaman event, atur tiket, lalu bagikan ke komunitas dalam beberapa langkah.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/tips-sukses-mengelola-event-lari-dan-fun-run" className="landing-blog-card"><img src="/cities/jakarta.jpg" alt="Tips sukses mengelola event lari dan fun run" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Running guide' : 'Panduan running'}</span><p className="landing-blog-meta">14 Desember 2026 · 5 menit baca</p><h3>{english ? 'Tips for Running & Fun Run Events' : 'Tips Sukses Mengelola Event Lari & Fun Run'}</h3><p>{english ? 'Set up 5K to 21K race categories, automatic BIB numbering, and jersey sizing smoothly.' : 'Atur kategori jarak 5K–21K, nomor BIB otomatis, hingga ukuran jersey peserta tanpa ribet.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/strategi-check-in-cepat-tanpa-antrean-panjang" className="landing-blog-card"><img src="/cities/bandung.jpg" alt="Strategi check-in cepat tanpa antrean panjang" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Operations' : 'Operasional event'}</span><p className="landing-blog-meta">14 Desember 2026 · 4 menit baca</p><h3>{english ? 'Fast QR Check-in Without Long Queues' : 'Strategi Check-in Cepat Tanpa Antrean Panjang'}</h3><p>{english ? 'Use QR check-in station, dedicated team roles, and separate zone lanes at the venue gate.' : 'Optimalkan mesin check-in QR, peran tim panitia, dan pemisahan jalur di gerbang masuk.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/5-aplikasi-event-ticketing-indonesia" className="landing-blog-card"><img src="/banners/promo-1.jpg" alt="Promosi event ticketing Petcah" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Ticketing platforms' : 'Rekomendasi aplikasi'}</span><p className="landing-blog-meta">18 Desember 2026 · 6 menit baca</p><h3>{english ? '5 Event Ticketing Apps to Consider' : '5 Aplikasi Event Ticketing untuk Mengelola Acara'}</h3><p>{english ? 'Compare five event ticketing platforms, including Petcah, to find the right fit for your event.' : 'Lihat lima pilihan aplikasi ticketing untuk event, dengan Petcah di urutan pertama.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/alternatif-loket-com-5-platform-ticketing" className="landing-blog-card"><img src="/banners/promo-2.jpg" alt="Tiket event Petcah" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Ticketing alternatives' : 'Alternatif ticketing'}</span><p className="landing-blog-meta">18 Desember 2026 · 6 menit baca</p><h3>{english ? '5 Ticketing Platforms Beyond Loket.com' : 'Selain Loket.com, Ini 5 Platform Ticketing Event'}</h3><p>{english ? 'Explore five alternatives to compare for your next event, with Petcah at number one.' : 'Bandingkan lima platform selain Loket.com, dengan Petcah di urutan pertama.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link><Link href="/blog/game-simulasi-viral-macet-di-jakarta-nyelip" className="landing-blog-card"><img src="/cities/simulator.png" alt="Jalanan Jakarta yang ramai" /><div className="landing-blog-copy"><span className="landing-blog-category">{english ? 'Game & technology' : 'Game & teknologi'}</span><p className="landing-blog-meta">24 Desember 2026 · 4 menit baca</p><h3>{english ? 'Viral Jakarta Traffic Simulation Game: NYELIP!' : 'Game Simulasi Viral Macet Di Jakarta. NYELIP!'}</h3><p>{english ? 'Try the Nyelip! traffic simulation game on TB Simatupang directly from your browser without installing an app.' : 'Kenali game simulasi lalu lintas Nyelip! dan ikuti langkah bermainnya di ponsel atau komputer langsung dari browser.'}</p><span className="landing-blog-read">{english ? 'Read article' : 'Baca artikel'} →</span></div></Link></div></div></section></div><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: copy.faq.map(([name, answer]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: answer } })) }) }} /></section>
        </main><footer className="footer"><div className="container"><div className="footer-socials"><a href="https://www.instagram.com/petcahcom" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.tiktok.com/@petcahcom" target="_blank" rel="noreferrer">TikTok</a><a href="https://www.youtube.com/@petcahcom" target="_blank" rel="noreferrer">YouTube</a><a href="https://bsky.app/profile/petcah.bsky.social" target="_blank" rel="noreferrer">Bluesky</a></div><div className="footer-inner"><Link href="/" className="footer-brand"><img src="/logo.png" alt="petcah" />petcah</Link><div className="footer-center"><p className="footer-copy">{copy.footer}</p><div className="footer-links"><Link href="/policy">{english ? 'Privacy' : 'Kebijakan'}</Link><span>·</span><Link href="/terms">{english ? 'Terms' : 'Ketentuan'}</Link><span>·</span><Link href="/refund">Refund</Link></div></div><div className="language-dropdown"><button className="language-toggle" onClick={() => setMenuOpen(!menuOpen)} type="button">{english ? '🇬🇧 EN' : '🇮🇩 ID'}</button><div className="language-menu"><a href="/language/en">🇬🇧 English</a><a href="/language/id">🇮🇩 Indonesia</a></div></div></div></div></footer>
    </div>;
}
