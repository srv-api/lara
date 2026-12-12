export function formatIDR(value: number | string | null | undefined): string {
    const num = Number(value ?? 0);
    if (!Number.isFinite(num)) return 'Rp 0';
    return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

export function formatDateTime(value: string | null | undefined, locale = 'id-ID'): string {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleString(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function formatDateOnly(value: string | null | undefined): string {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value.slice(0, 10);
    return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

export function formatAgeBadge(
    ageRestriction?: string | null,
    minAge?: number | null,
    maxAge?: number | null,
): string {
    switch (ageRestriction) {
        case 'kids':
            return 'Anak & Keluarga';
        case '13+':
            return '13+';
        case '17+':
            return '17+';
        case '18+':
            return '18+';
        case '21+':
            return '21+';
        case 'custom':
            if (minAge && maxAge) return `${minAge}–${maxAge} Thn`;
            if (minAge) return `${minAge}+ Thn`;
            if (maxAge) return `≤${maxAge} Thn`;
            return 'Custom';
        default:
            return 'Semua Umur';
    }
}

export const EVENT_CATEGORIES = [
    'Agama & Spiritualitas',
    'Aktivitas Sekolah & Kampus',
    'Bisnis & Keuangan',
    'Fashion & Kecantikan',
    'Hobi & Gaya Hidup',
    'Keluarga & Anak',
    'Kesehatan & Kebugaran',
    'Komedi & Pertunjukan',
    'Lingkungan & Keberlanjutan',
    'Makanan & Minuman',
    'Media & Hiburan',
    'Musik',
    'Olahraga & Kebugaran',
    'Otomotif',
    'Pendidikan',
    'Pengembangan Diri',
    'Perjalanan & Alam Terbuka',
    'Sains & Teknologi',
    'Seni & Budaya',
    'Sosial & Politik',
] as const;

export const LOCALE_LABELS: Record<string, string> = {
    id: 'Indonesia',
    en: 'English',
    ms: 'Melayu',
    th: 'ไทย',
    ja: '日本語',
    ko: '한국어',
};

export function getLandingCopy(locale: string) {
    if (locale === 'en') {
        return {
            navClaim: 'Start Claim',
            navOverlay: 'Stream Overlay',
            navEvent: 'Event',
            signIn: 'Sign In',
            getStarted: 'Get Started',
            dashboard: 'Dashboard',
            heroBadge: 'Creator Monetization & Event Platform',
            heroTitle: 'One Creator Link, Stream Alerts & Instant E-Tickets.',
            heroSubtitle:
                'Build your petcah.com/username page, display live QRIS tipping overlays in OBS Studio, and sell zoned event tickets with Midtrans Snap.',
            claimPlaceholder: 'username',
            claimBtn: 'Claim Username',
            eventsKicker: 'Event Tickets',
            eventsTitle: 'Upcoming Events & Ticket Registration',
            eventsSub:
                'Discover workshops, webinars, and community meetups-reserve your seat with instant e-ticket confirmation or host your own event.',
            allCategories: 'All Categories',
            viewTicket: 'Register / Buy Ticket',
            freeLabel: 'Free',
            fromLabel: 'Starts from',
            featuresKicker: 'Core Capabilities',
            featuresTitle: 'Built for Creator, live streams, and event tickets',
            featuresSub:
                'Turn audience traffic into link clicks, live stream tips, and confirmed event registrations from one unified dashboard.',
            hostEvent: 'Host an Event',
            seeAllEvents: 'Explore All Events',
        };
    }
    return {
        navClaim: 'Start Claim',
        navOverlay: 'Stream Overlay',
        navEvent: 'Event',
        signIn: 'Masuk',
        getStarted: 'Mulai Gratis',
        dashboard: 'Dashboard',
        heroBadge: 'Platform Kreator, Live Stream & E-Ticket',
        heroTitle: 'Satu Link Kreator, Alert Live Stream & Tiket Event.',
        heroSubtitle:
            'Buat halaman petcah.com/username, tampilkan overlay tip QRIS real-time di OBS Studio, dan jual tiket event dengan zona kursi & Midtrans Snap.',
        claimPlaceholder: 'username',
        claimBtn: 'Klaim Username',
        eventsKicker: 'Event Tickets',
        eventsTitle: 'Upcoming Events & Ticket Registration',
        eventsSub:
            'Temukan konser, workshop, webinar, dan meetup komunitas-pesan kursi atau zona pilihan Anda dengan e-ticket otomatis.',
        allCategories: 'Semua Kategori',
        viewTicket: 'Pesan Tiket',
        freeLabel: 'Gratis',
        fromLabel: 'Mulai dari',
        featuresKicker: 'Core Capabilities',
        featuresTitle: 'Built for Creator, live streams, and event tickets',
        featuresSub:
            'Ubah trafik audiens menjadi klik tautan, tip siaran langsung, dan registrasi tiket event terkonfirmasi dari satu dashboard terpadu.',
        hostEvent: 'Buat Event Sendiri',
        seeAllEvents: 'Lihat Semua Event',
    };
}
