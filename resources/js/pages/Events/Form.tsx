import { Head, Link, useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import DashboardNav from '../DashboardNav';
import { formatAgeBadge, formatIDR } from '../../lib/petcah';

type ZoneForm = {
    id?: string;
    name: string;
    seating_type: string;
    price: number;
    capacity: number | '';
    seat_prefix: string;
    seat_start: number;
    bib_prefix: string;
    description: string;
    badge_color: string;
};

type EventModel = {
    id: string;
    slug: string;
    title: string;
    tagline?: string;
    description?: string | null;
    category: string;
    event_type: string;
    age_restriction: string;
    min_age?: number | null;
    max_age?: number | null;
    require_id_verification: boolean;
    seating_mode: string;
    starts_at: string;
    ends_at?: string | null;
    sales_starts_at?: string | null;
    sales_ends_at?: string | null;
    venue_name?: string | null;
    city?: string | null;
    location?: string | null;
    maps_url?: string | null;
    meeting_url?: string | null;
    organizer_name?: string | null;
    organizer_contact?: string | null;
    banner_url?: string | null;
    dress_code?: string | null;
    terms_conditions?: string | null;
    tags?: string | null;
    ticket_price: string | number;
    capacity?: number | null;
    max_tickets_per_order: number;
    is_refundable: boolean;
    status: string;
    visibility: string;
    bib_enabled: boolean;
    bib_prefix?: string | null;
    bib_start: number;
    bib_digits: number;
    jersey_sizes?: string | null;
    jersey_size_quantities?: string | null;
    jersey_size_selection_enabled: boolean;
    jersey_image_url?: string | null;
};

type AgeOption = { value: string; label: string; default_min_age?: number | null };
const JERSEY_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];

function defaultJerseySizes(value?: string | null): string[] {
    if (!value) return [];
    try {
        const sizes: unknown = JSON.parse(value);
        return Array.isArray(sizes) ? sizes.filter((size): size is string => JERSEY_SIZES.includes(size)) : [];
    } catch {
        return [];
    }
}

function defaultJerseyQuantities(value?: string | null): Record<string, number> {
    if (!value) return {};
    try {
        const quantities: unknown = JSON.parse(value);
        return quantities && typeof quantities === 'object' && !Array.isArray(quantities)
            ? Object.fromEntries(Object.entries(quantities).filter(([size, count]) => JERSEY_SIZES.includes(size) && typeof count === 'number'))
            : {};
    } catch {
        return {};
    }
}

function toLocalDateTimeInput(val?: string | null): string {
    if (!val) return '';
    const date = new Date(val);
    if (!Number.isFinite(date.getTime())) return '';
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
}

function toTimestamp(value: string): string | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString() : value;
}

export default function Form({
    mode,
    event,
    zones: initialZones = [],
    categories,
    age_restrictions,
    organizer_default = '',
}: {
    mode: 'create' | 'edit';
    event?: EventModel;
    zones?: Array<{
        id: string;
        name: string;
        seating_type: string;
        price: string | number;
        capacity?: number | null;
        seat_prefix?: string | null;
        seat_start?: number | null;
        bib_prefix?: string | null;
        description?: string | null;
        badge_color?: string;
    }>;
    categories: string[];
    age_restrictions: AgeOption[];
    organizer_default?: string;
}) {
    const [zones, setZones] = useState<ZoneForm[]>(
        initialZones.map((z) => ({
            id: z.id,
            name: z.name,
            seating_type: z.seating_type || 'free',
            price: Number(z.price ?? 0),
            capacity: z.capacity ?? '',
            seat_prefix: z.seat_prefix ?? '',
            seat_start: z.seat_start ?? 1,
            bib_prefix: z.bib_prefix ?? '',
            description: z.description ?? '',
            badge_color: z.badge_color ?? '#C20E2F',
        })),
    );
    const [uploadingBanner, setUploadingBanner] = useState(false);
    const [uploadingJerseyImage, setUploadingJerseyImage] = useState(false);
    const [runningTemplateActive, setRunningTemplateActive] = useState(
        Boolean(
            event?.bib_enabled ||
                event?.jersey_size_selection_enabled ||
                event?.jersey_image_url ||
                /lari|running|marathon|fun run|\b\d+k\b/i.test(`${event?.title ?? ''} ${event?.tagline ?? ''} ${event?.category ?? ''}`),
        ),
    );

    const form = useForm({
        title: event?.title ?? '',
        tagline: event?.tagline ?? '',
        description: event?.description ?? '',
        category: event?.category ?? categories[0] ?? 'Musik',
        event_type: event?.event_type ?? 'offline',
        age_restriction: event?.age_restriction ?? 'all',
        min_age: event?.min_age ?? '',
        max_age: event?.max_age ?? '',
        require_id_verification: event?.require_id_verification ?? false,
        seating_mode: event?.seating_mode ?? 'general',
        starts_at: toLocalDateTimeInput(event?.starts_at),
        ends_at: toLocalDateTimeInput(event?.ends_at),
        sales_starts_at: toLocalDateTimeInput(event?.sales_starts_at),
        sales_ends_at: toLocalDateTimeInput(event?.sales_ends_at),
        venue_name: event?.venue_name ?? '',
        city: event?.city ?? '',
        location: event?.location ?? '',
        maps_url: event?.maps_url ?? '',
        meeting_url: event?.meeting_url ?? '',
        organizer_name: event?.organizer_name ?? organizer_default,
        organizer_contact: event?.organizer_contact ?? '',
        banner_url: event?.banner_url ?? '',
        dress_code: event?.dress_code ?? '',
        terms_conditions: event?.terms_conditions ?? '',
        tags: event?.tags ?? '',
        price: Number(event?.ticket_price ?? 0),
        capacity: event?.capacity ?? '',
        max_tickets_per_order: event?.max_tickets_per_order ?? 5,
        is_refundable: event?.is_refundable ?? false,
        status: event?.status ?? 'published',
        visibility: event?.visibility ?? 'public',
        bib_enabled: event?.bib_enabled ?? false,
        bib_prefix: event?.bib_prefix ?? '',
        bib_start: event?.bib_start ?? 1,
        bib_digits: event?.bib_digits ?? 4,
        jersey_sizes: JSON.stringify(defaultJerseySizes(event?.jersey_sizes)),
        jersey_size_quantities: JSON.stringify(defaultJerseyQuantities(event?.jersey_size_quantities)),
        jersey_size_selection_enabled: event?.jersey_size_selection_enabled ?? false,
        jersey_image_url: event?.jersey_image_url ?? '',
        zones_json: '',
    });

    function addZone() {
        setZones((prev) => [
            ...prev,
            {
                name: '',
                seating_type: 'numbered',
                price: 100000,
                capacity: 50,
                seat_prefix: 'A',
                seat_start: 1,
                bib_prefix: '',
                description: '',
                badge_color: '#C20E2F',
            },
        ]);
    }

    function applyConcertTemplate() {
        setRunningTemplateActive(false);
        form.setData('bib_enabled', false);
        form.setData('jersey_sizes', '[]');
        form.setData('jersey_size_quantities', '{}');
        form.setData('jersey_size_selection_enabled', false);
        form.setData('bib_prefix', '');
        form.setData('max_tickets_per_order', 5);
        form.setData('seating_mode', 'zoned');
        setZones([
            {
                name: 'VIP Front Row',
                seating_type: 'numbered',
                price: 500000,
                capacity: 40,
                seat_prefix: 'VIP-',
                seat_start: 1,
                bib_prefix: '',
                description: 'Kursi terdepan + Meet & Greet',
                badge_color: '#C20E2F',
            },
            {
                name: 'Festival Standing',
                seating_type: 'standing',
                price: 250000,
                capacity: 200,
                seat_prefix: 'FST-',
                seat_start: 1,
                bib_prefix: '',
                description: 'Area berdiri dekat panggung',
                badge_color: '#0F172A',
            },
        ]);
    }

    function applySeminarTemplate() {
        setRunningTemplateActive(false);
        form.setData('bib_enabled', false);
        form.setData('jersey_sizes', '[]');
        form.setData('jersey_size_quantities', '{}');
        form.setData('jersey_size_selection_enabled', false);
        form.setData('bib_prefix', '');
        form.setData('max_tickets_per_order', 5);
        form.setData('seating_mode', 'zoned');
        setZones([
            {
                name: 'Reguler Seat',
                seating_type: 'free',
                price: 75000,
                capacity: 150,
                seat_prefix: 'REG-',
                seat_start: 1,
                bib_prefix: '',
                description: 'Sertifikat digital + e-book materi',
                badge_color: '#334155',
            },
            {
                name: 'Executive Table',
                seating_type: 'numbered',
                price: 200000,
                capacity: 30,
                seat_prefix: 'EXE-',
                seat_start: 1,
                bib_prefix: '',
                description: 'Baris depan + Makan siang + Q&A eksklusif',
                badge_color: '#C20E2F',
            },
        ]);
    }

    function applyPartyTemplate() {
        setRunningTemplateActive(false);
        form.setData('category', 'Musik');
        form.setData('event_type', 'offline');
        form.setData('seating_mode', 'zoned');
        form.setData('bib_enabled', false);
        form.setData('jersey_sizes', '[]');
        form.setData('jersey_size_quantities', '{}');
        form.setData('jersey_size_selection_enabled', false);
        form.setData('bib_prefix', '');
        form.setData('max_tickets_per_order', 5);
        setZones([
            {
                name: 'Presale Party Pass',
                seating_type: 'standing',
                price: 75000,
                capacity: 100,
                seat_prefix: '',
                seat_start: 1,
                bib_prefix: '',
                description: 'Tiket presale dengan harga spesial',
                badge_color: '#7C3AED',
            },
            {
                name: 'Regular Party Pass',
                seating_type: 'standing',
                price: 100000,
                capacity: 200,
                seat_prefix: '',
                seat_start: 1,
                bib_prefix: '',
                description: 'Akses masuk ke area party',
                badge_color: '#C20E2F',
            },
            {
                name: 'VIP Table',
                seating_type: 'free',
                price: 500000,
                capacity: 20,
                seat_prefix: '',
                seat_start: 1,
                bib_prefix: '',
                description: 'Akses area VIP dan meja khusus',
                badge_color: '#D97706',
            },
        ]);
    }

    function applyRunningTemplate() {
        setRunningTemplateActive(true);
        form.setData('category', 'Olahraga & Kebugaran');
        form.setData('event_type', 'offline');
        form.setData('seating_mode', 'zoned');
        form.setData('tagline', 'Race 5K / 10K / Half Marathon');
        form.setData('bib_enabled', true);
        form.setData('jersey_sizes', JSON.stringify(JERSEY_SIZES));
        form.setData('jersey_size_quantities', JSON.stringify(Object.fromEntries(JERSEY_SIZES.map((size) => [size, 0]))));
        form.setData('jersey_size_selection_enabled', false);
        form.setData('bib_prefix', 'BIB-');
        form.setData('bib_start', 1);
        form.setData('bib_digits', 4);
        form.setData('max_tickets_per_order', 1);
        setZones([
            {
                name: '5K Fun Run',
                seating_type: 'free',
                price: 150000,
                capacity: 500,
                seat_prefix: '',
                seat_start: 1,
                bib_prefix: '5K-',
                description: 'Jarak 5 km + medali finisher',
                badge_color: '#0EA5E9',
            },
            {
                name: '10K',
                seating_type: 'free',
                price: 200000,
                capacity: 300,
                seat_prefix: '',
                seat_start: 1,
                bib_prefix: '10K-',
                description: 'Jarak 10 km + jersey (S–3XL) + medali finisher',
                badge_color: '#C20E2F',
            },
            {
                name: 'Half Marathon 21K',
                seating_type: 'free',
                price: 350000,
                capacity: 150,
                seat_prefix: '',
                seat_start: 1,
                bib_prefix: 'HM-',
                description: 'Jarak 21,1 km + jersey (S–3XL) + medali finisher',
                badge_color: '#0F172A',
            },
        ]);
    }

    async function handleBannerFile(file: File | null) {
        if (!file) return;
        setUploadingBanner(true);
        try {
            const fd = new FormData();
            fd.append('banner', file);
            const res = await fetch('/events/upload-banner', { method: 'POST', body: fd });
            const json = await res.json();
            if (json.url) {
                form.setData('banner_url', json.url);
            }
        } finally {
            setUploadingBanner(false);
        }
    }

    async function handleJerseyImageFile(file: File | null) {
        if (!file) return;
        setUploadingJerseyImage(true);
        try {
            const fd = new FormData();
            fd.append('banner', file);
            const res = await fetch('/events/upload-banner', { method: 'POST', body: fd });
            const json = await res.json();
            if (json.url) {
                form.setData('jersey_image_url', json.url);
            }
        } finally {
            setUploadingJerseyImage(false);
        }
    }

    function submit(e: FormEvent) {
        e.preventDefault();
        const serializedZones = JSON.stringify(
            zones.map((z) => ({
                ...z,
                price: Number(z.price || 0),
                capacity: z.capacity === '' ? null : Number(z.capacity),
                seat_start: Number(z.seat_start || 1),
            })),
        );
        form.transform((data) => ({
            ...data,
            starts_at: toTimestamp(data.starts_at) ?? data.starts_at,
            ends_at: toTimestamp(data.ends_at),
            sales_starts_at: toTimestamp(data.sales_starts_at),
            sales_ends_at: toTimestamp(data.sales_ends_at),
            price: Number(data.price || 0),
            capacity: data.capacity === '' ? null : Number(data.capacity),
            min_age: data.min_age === '' ? null : Number(data.min_age),
            max_age: data.max_age === '' ? null : Number(data.max_age),
            max_tickets_per_order: data.bib_enabled ? 1 : Number(data.max_tickets_per_order || 5),
            bib_start: Number(data.bib_start || 1),
            bib_digits: Number(data.bib_digits || 4),
            zones_json: serializedZones,
        }));
        if (mode === 'edit' && event) {
            form.put(`/events/${event.slug}`);
        } else {
            form.post('/events');
        }
    }

    const previewPrice =
        zones.length > 0 ? Math.min(...zones.map((z) => Number(z.price || 0))) : Number(form.data.price || 0);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`${mode === 'edit' ? 'Edit Event' : 'Buat Event Baru'} - petcah.`} />
            <DashboardNav />

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link href="/events/my-events" className="text-xs font-semibold text-[#C20E2F] hover:underline">
                            ← Kembali ke My Events
                        </Link>
                        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                            {mode === 'edit' ? `Edit Event: ${event?.title}` : 'Buat Event & Pengaturan Tiket'}
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Lengkapi kategori, batasan usia, zona duduk (sitter), harga tiket, dan jadwal sesuai standar
                            event profesional.
                        </p>
                        <Link href="/events/fees" className="mt-2 inline-flex text-sm font-semibold text-[#C20E2F] hover:underline">
                            Pelajari biaya layanan dan simulasi pendapatan →
                        </Link>
                    </div>
                </div>

                <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_0.9fr]">
                    <form onSubmit={submit} className="space-y-6">
                        {/* 1. Informasi Utama */}
                        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="text-base font-bold text-slate-900">1. Informasi Utama & Kategori</h2>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Judul Event *
                                    <input
                                        required
                                        value={form.data.title}
                                        onChange={(e) => form.setData('title', e.target.value)}
                                        placeholder="Contoh: Jakarta Indie Music Fest 2026"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Tagline Singkat
                                    <input
                                        value={form.data.tagline}
                                        onChange={(e) => form.setData('tagline', e.target.value)}
                                        placeholder="Ringkasan 1 kalimat untuk kartu event"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Kategori Event (20 Standar) *
                                    <select
                                        value={form.data.category}
                                        onChange={(e) => form.setData('category', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    >
                                        {categories.map((c) => (
                                            <option key={c} value={c}>
                                                {c}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Format Penyelenggaraan *
                                    <select
                                        value={form.data.event_type}
                                        onChange={(e) => form.setData('event_type', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    >
                                        <option value="offline">Offline (Tatap Muka)</option>
                                        <option value="online">Online (Live / Webinar)</option>
                                        <option value="hybrid">Hybrid (Offline + Online)</option>
                                    </select>
                                </label>
                                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Deskripsi Event
                                    <textarea
                                        rows={4}
                                        value={form.data.description}
                                        onChange={(e) => form.setData('description', e.target.value)}
                                        placeholder="Jelaskan rundown, bintang tamu, fasilitas peserta..."
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                </label>
                            </div>
                        </section>

                        {/* 2. Batasan Umur & Kepatuhan */}
                        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="text-base font-bold text-slate-900">2. Batasan Umur (Age Restriction)</h2>
                            <div className="mt-4 grid gap-4 sm:grid-cols-3">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Kategori Usia
                                    <select
                                        value={form.data.age_restriction}
                                        onChange={(e) => form.setData('age_restriction', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    >
                                        {age_restrictions.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Usia Minimal (Opsional)
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={form.data.min_age}
                                        onChange={(e) => form.setData('min_age', e.target.value)}
                                        placeholder="Mis. 18"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Usia Maksimal (Opsional)
                                    <input
                                        type="number"
                                        min={0}
                                        max={120}
                                        value={form.data.max_age}
                                        onChange={(e) => form.setData('max_age', e.target.value)}
                                        placeholder="Opsional"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                </label>
                            </div>
                            <label className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={form.data.require_id_verification}
                                    onChange={(e) => form.setData('require_id_verification', e.target.checked)}
                                />
                                Wajib menunjukkan KTP/Kartu Identitas saat check-in di lokasi
                            </label>
                        </section>

                        {/* 3. Jadwal & Lokasi */}
                        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="text-base font-bold text-slate-900">3. Jadwal Pelaksanaan & Lokasi</h2>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Mulai Acara *
                                    <input
                                        type="datetime-local"
                                        required
                                        value={form.data.starts_at}
                                        onChange={(e) => form.setData('starts_at', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Selesai Acara
                                    <input
                                        type="datetime-local"
                                        value={form.data.ends_at}
                                        onChange={(e) => form.setData('ends_at', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Penjualan Dibuka
                                    <input
                                        type="datetime-local"
                                        value={form.data.sales_starts_at}
                                        onChange={(e) => form.setData('sales_starts_at', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Penjualan Ditutup
                                    <input
                                        type="datetime-local"
                                        value={form.data.sales_ends_at}
                                        onChange={(e) => form.setData('sales_ends_at', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Nama Venue / Gedung
                                    <input
                                        value={form.data.venue_name}
                                        onChange={(e) => form.setData('venue_name', e.target.value)}
                                        placeholder="GBK Basket Hall / Zoom"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Kota
                                    <input
                                        value={form.data.city}
                                        onChange={(e) => form.setData('city', e.target.value)}
                                        placeholder="Jakarta Selatan"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Alamat Lengkap
                                    <input
                                        value={form.data.location}
                                        onChange={(e) => form.setData('location', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    URL Google Maps
                                    <input
                                        type="url"
                                        value={form.data.maps_url}
                                        onChange={(e) => form.setData('maps_url', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    URL Streaming / Meeting
                                    <input
                                        type="url"
                                        value={form.data.meeting_url}
                                        onChange={(e) => form.setData('meeting_url', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                            </div>
                        </section>

                        {/* 4. Harga, Kapasitas & Zona Sitter */}
                        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        4. Pengaturan Harga & Zona / Sitter
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Atur mode tempat duduk dan daftar kategori tiket/zona Anda.
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={applyConcertTemplate}
                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300"
                                    >
                                        Template Konser
                                    </button>
                                    <button
                                        type="button"
                                        onClick={applySeminarTemplate}
                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300"
                                    >
                                        Template Seminar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={applyPartyTemplate}
                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300"
                                    >
                                        Template Party
                                    </button>
                                    <button
                                        type="button"
                                        onClick={applyRunningTemplate}
                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300"
                                    >
                                        Template Running
                                    </button>
                                    <button
                                        type="button"
                                        onClick={addZone}
                                        className="rounded-lg bg-[#C20E2F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#a00b26]"
                                    >
                                        + Tambah Zona
                                    </button>
                                </div>
                            </div>

                            <div className="mt-4 grid gap-4 sm:grid-cols-4">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Mode Tempat Duduk
                                    <select
                                        value={form.data.seating_mode}
                                        onChange={(e) => form.setData('seating_mode', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                    >
                                        <option value="general">Free Seating / Umum</option>
                                        <option value="numbered">Numbered Seat (Nomor Kursi)</option>
                                        <option value="zoned">Multi-Zona / Sitter</option>
                                        <option value="mixed">Campuran (Kursi + Standing)</option>
                                    </select>
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Harga Dasar (jika tanpa zona)
                                    <input
                                        type="number"
                                        min={0}
                                        value={form.data.price}
                                        onChange={(e) => form.setData('price', Number(e.target.value))}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Kapasitas Total
                                    <input
                                        type="number"
                                        min={1}
                                        value={form.data.capacity}
                                        onChange={(e) => form.setData('capacity', e.target.value)}
                                        placeholder="Opsional"
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Maks Tiket / Order
                                    {form.data.bib_enabled ? (
                                        <span className="mt-1.5 block rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-600">
                                            1 tiket per pesanan
                                            <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                                                Dikunci otomatis karena setiap tiket mendapat nomor BIB.
                                            </span>
                                        </span>
                                    ) : (
                                        <input
                                            type="number"
                                            min={1}
                                            max={20}
                                            value={form.data.max_tickets_per_order}
                                            onChange={(e) =>
                                                form.setData('max_tickets_per_order', Number(e.target.value))
                                            }
                                            className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                        />
                                    )}
                                </label>
                            </div>

                            {zones.length > 0 && (
                                <div className="mt-5 space-y-4">
                                    {zones.map((z, idx) => (
                                        <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-[#C20E2F]">
                                                    Zona #{idx + 1}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setZones((prev) => prev.filter((_, i) => i !== idx))}
                                                    className="text-xs font-semibold text-rose-600 hover:underline"
                                                >
                                                    Hapus Zona
                                                </button>
                                            </div>
                                            <div className="mt-3 grid gap-3 sm:grid-cols-4">
                                                <input
                                                    required
                                                    placeholder="Nama Zona (VIP / CAT 1)"
                                                    value={z.name}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setZones((prev) =>
                                                            prev.map((it, i) => (i === idx ? { ...it, name: v } : it)),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                />
                                                <select
                                                    value={z.seating_type}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setZones((prev) =>
                                                            prev.map((it, i) =>
                                                                i === idx ? { ...it, seating_type: v } : it,
                                                            ),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                >
                                                    <option value="numbered">Numbered Seat</option>
                                                    <option value="free">Free Seating</option>
                                                    <option value="standing">Standing / Festival</option>
                                                </select>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    placeholder="Harga (Rp)"
                                                    value={z.price}
                                                    onChange={(e) => {
                                                        const v = Number(e.target.value);
                                                        setZones((prev) =>
                                                            prev.map((it, i) => (i === idx ? { ...it, price: v } : it)),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                />
                                                <input
                                                    type="number"
                                                    min={1}
                                                    placeholder="Kuota Zona"
                                                    value={z.capacity}
                                                    onChange={(e) => {
                                                        const v = e.target.value === '' ? '' : Number(e.target.value);
                                                        setZones((prev) =>
                                                            prev.map((it, i) =>
                                                                i === idx ? { ...it, capacity: v } : it,
                                                            ),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                />
                                                <input
                                                    placeholder="Prefix Kursi (A / VIP-)"
                                                    value={z.seat_prefix}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setZones((prev) =>
                                                            prev.map((it, i) =>
                                                                i === idx ? { ...it, seat_prefix: v } : it,
                                                            ),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                />
                                                <input
                                                    type="number"
                                                    min={1}
                                                    placeholder="No Awal"
                                                    value={z.seat_start}
                                                    onChange={(e) => {
                                                        const v = Number(e.target.value);
                                                        setZones((prev) =>
                                                            prev.map((it, i) =>
                                                                i === idx ? { ...it, seat_start: v } : it,
                                                            ),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                />
                                                {form.data.bib_enabled && (
                                                    <input
                                                        placeholder="Prefix BIB (5K- / HM-)"
                                                        value={z.bib_prefix}
                                                        onChange={(e) => {
                                                            const v = e.target.value;
                                                            setZones((prev) =>
                                                                prev.map((it, i) =>
                                                                    i === idx ? { ...it, bib_prefix: v } : it,
                                                                ),
                                                            );
                                                        }}
                                                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                    />
                                                )}
                                                <input
                                                    placeholder="Benefit / Catatan zona"
                                                    value={z.description}
                                                    onChange={(e) => {
                                                        const v = e.target.value;
                                                        setZones((prev) =>
                                                            prev.map((it, i) =>
                                                                i === idx ? { ...it, description: v } : it,
                                                            ),
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm sm:col-span-2"
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {runningTemplateActive && <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                <div className="mb-4 grid gap-4 sm:grid-cols-2">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Upload Foto Jersey (Tidak Wajib)
                                        <input
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.webp"
                                            onChange={(e) => void handleJerseyImageFile(e.target.files?.[0] ?? null)}
                                            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white p-2 text-xs"
                                        />
                                        {uploadingJerseyImage && (
                                            <span className="mt-1 block text-[#C20E2F]">Mengunggah foto jersey...</span>
                                        )}
                                    </label>
                                    <label className="block text-xs font-semibold text-slate-700">
                                        URL Foto Jersey (Opsional)
                                        <input
                                            value={form.data.jersey_image_url}
                                            onChange={(e) => form.setData('jersey_image_url', e.target.value)}
                                            placeholder="https://... atau /storage/..."
                                            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                        />
                                    </label>
                                    {form.data.jersey_image_url && (
                                        <div className="sm:col-span-2 flex items-center gap-3">
                                            <img
                                                src={form.data.jersey_image_url}
                                                alt="Preview Jersey"
                                                className="h-20 w-20 rounded-xl border border-slate-200 object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => form.setData('jersey_image_url', '')}
                                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                Hapus Foto Jersey
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={form.data.jersey_size_selection_enabled}
                                        onChange={(e) => form.setData('jersey_size_selection_enabled', e.target.checked)}
                                    />
                                    Peserta boleh memilih ukuran jersey saat mendaftar (Tidak Wajib)
                                </label>
                                <fieldset className="mt-3">
                                    <legend className="text-xs font-semibold text-slate-700">Ukuran jersey tersedia (Tidak Wajib)</legend>
                                    <div className="mt-2 flex flex-wrap gap-3">
                                        {JERSEY_SIZES.map((size) => {
                                            const selected = defaultJerseySizes(form.data.jersey_sizes).includes(size);
                                            return (
                                                <label key={size} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700">
                                                    <input type="checkbox" checked={selected} onChange={() => {
                                                        const next = selected
                                                            ? defaultJerseySizes(form.data.jersey_sizes).filter((value) => value !== size)
                                                            : [...defaultJerseySizes(form.data.jersey_sizes), size];
                                                        form.setData('jersey_sizes', JSON.stringify(JERSEY_SIZES.filter((value) => next.includes(value))));
                                                    }} />
                                                    <span>{size}</span>
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        max={1000000}
                                                        disabled={!selected}
                                                        aria-label={`Ketersediaan jersey ukuran ${size}`}
                                                        placeholder="Jumlah"
                                                        value={defaultJerseyQuantities(form.data.jersey_size_quantities)[size] ?? ''}
                                                        onChange={(e) => {
                                                            const quantities = defaultJerseyQuantities(form.data.jersey_size_quantities);
                                                            quantities[size] = e.target.value === '' ? 0 : Number(e.target.value);
                                                            form.setData('jersey_size_quantities', JSON.stringify(quantities));
                                                        }}
                                                        className="w-24 rounded-md border border-slate-200 px-2 py-1 text-xs disabled:bg-slate-100"
                                                    />
                                                </label>
                                            );
                                        })}
                                    </div>
                                    {form.data.jersey_size_selection_enabled && <p className="mt-2 text-[11px] text-slate-500">Isi jumlah ketersediaan untuk setiap ukuran yang dicentang.</p>}
                                </fieldset>
                                <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={form.data.bib_enabled}
                                        onChange={(e) => form.setData('bib_enabled', e.target.checked)}
                                    />
                                    Buat nomor BIB otomatis untuk setiap peserta
                                </label>
                                <p className="mt-1 text-xs text-slate-500">
                                    Nomor BIB dibuat sekali saat pendaftaran peserta dikonfirmasi (setelah lunas atau
                                    gratis). Satu tiket = satu peserta, jadi maksimal tiket per pesanan dikunci ke 1.
                                    Gunakan template Running untuk kategori lari dengan prefix BIB per jarak.
                                </p>
                                {form.data.bib_enabled && (
                                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Prefix BIB Default
                                            <input
                                                value={form.data.bib_prefix}
                                                onChange={(e) => form.setData('bib_prefix', e.target.value)}
                                                placeholder="BIB-"
                                                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                            />
                                        </label>
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Nomor BIB Pertama
                                            <input
                                                type="number"
                                                min={1}
                                                max={1000000}
                                                value={form.data.bib_start}
                                                onChange={(e) => form.setData('bib_start', Number(e.target.value))}
                                                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                            />
                                        </label>
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Jumlah Digit
                                            <input
                                                type="number"
                                                min={1}
                                                max={8}
                                                value={form.data.bib_digits}
                                                onChange={(e) => form.setData('bib_digits', Number(e.target.value))}
                                                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                            />
                                        </label>
                                    </div>
                                )}
                            </div>}
                        </section>

                        {/* 5. Banner, Penyelenggara & Publikasi */}
                        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="text-base font-bold text-slate-900">5. Banner, Penyelenggara & Publikasi</h2>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Upload Gambar Banner
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.webp"
                                        onChange={(e) => void handleBannerFile(e.target.files?.[0] ?? null)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 p-2 text-xs"
                                    />
                                    {uploadingBanner && (
                                        <span className="mt-1 block text-[#C20E2F]">Mengunggah banner...</span>
                                    )}
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Banner Event * (Upload gambar atau isi URL)
                                    <input
                                        required
                                        value={form.data.banner_url}
                                        onChange={(e) => form.setData('banner_url', e.target.value)}
                                        placeholder="https://... atau /storage/..."
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Nama Penyelenggara
                                    <input
                                        value={form.data.organizer_name}
                                        onChange={(e) => form.setData('organizer_name', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Kontak Penyelenggara (WA / Email)
                                    <input
                                        value={form.data.organizer_contact}
                                        onChange={(e) => form.setData('organizer_contact', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Dress Code / Aturan Pakaian
                                    <input
                                        value={form.data.dress_code}
                                        onChange={(e) => form.setData('dress_code', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Status Publikasi
                                    <select
                                        value={form.data.status}
                                        onChange={(e) => form.setData('status', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                                    >
                                        <option value="published">Published (Tampil & Buka Pendaftaran)</option>
                                        <option value="draft">Draft (Pratinjau Penyelenggara Saja)</option>
                                    </select>
                                </label>
                                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Syarat & Ketentuan Event
                                    <textarea
                                        rows={3}
                                        value={form.data.terms_conditions}
                                        onChange={(e) => form.setData('terms_conditions', e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                                    />
                                </label>
                            </div>
                        </section>

                        {Object.values(form.errors).length > 0 && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                                {Object.values(form.errors).join(' ')}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="w-full rounded-2xl bg-[#C20E2F] px-6 py-4 text-sm font-extrabold uppercase tracking-wider text-white shadow-md transition hover:bg-[#a00b26] disabled:opacity-50"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : mode === 'edit'
                                    ? 'Simpan Perubahan Event'
                                    : 'Publikasikan Event Sekarang'}
                        </button>
                    </form>

                    {/* Live Preview Sidebar */}
                    <aside className="h-fit lg:sticky lg:top-24">
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <p className="text-xs font-bold uppercase tracking-widest text-[#C20E2F]">
                                Live Card Preview
                            </p>
                            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="relative h-44 bg-slate-100">
                                    {form.data.banner_url ? (
                                        <img
                                            src={form.data.banner_url}
                                            alt="Banner Preview"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-rose-600 via-[#C20E2F] to-slate-900 p-4 text-center font-extrabold text-white">
                                            {form.data.title || 'Judul Event Anda'}
                                        </div>
                                    )}
                                    <div className="absolute left-3 top-3 flex gap-1.5">
                                        <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#C20E2F]">
                                            {form.data.category}
                                        </span>
                                        <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                            {formatAgeBadge(
                                                form.data.age_restriction,
                                                form.data.min_age === '' ? null : Number(form.data.min_age),
                                                form.data.max_age === '' ? null : Number(form.data.max_age),
                                            )}
                                        </span>
                                    </div>
                                </div>
                                <div className="p-4">
                                    <h3 className="text-lg font-bold text-slate-900">
                                        {form.data.title || 'Judul Event Anda'}
                                    </h3>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {form.data.venue_name || form.data.city || 'Lokasi belum diisi'}
                                    </p>
                                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                                        <span className="text-base font-extrabold text-[#C20E2F]">
                                            {previewPrice <= 0 ? 'Gratis' : formatIDR(previewPrice)}
                                        </span>
                                        <span className="text-xs font-semibold text-slate-500">
                                            {zones.length} zona
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}
