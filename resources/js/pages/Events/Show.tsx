import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { formatDateTime, formatIDR } from '../../lib/petcah';

type Zone = {
    id: number;
    name: string;
    seating_type: string;
    price: string | number;
    capacity?: number | null;
    registered_count: number;
    seat_prefix?: string | null;
    description?: string | null;
    badge_color: string;
};

type EventDetail = {
    id: number;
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
    is_free: boolean;
    ticket_price: string | number;
    capacity?: number | null;
    registrations_count: number;
    max_tickets_per_order: number;
    is_refundable: boolean;
    status: string;
    bib_enabled: boolean;
    jersey_sizes?: string | null;
    jersey_size_selection_enabled: boolean;
    jersey_image_url?: string | null;
};

type AdditionalAttendee = {
    ktp_number: string;
    name: string;
    email: string;
    phone: string;
    gender: string;
    jersey_size: string;
};

type PendingOrder = {
    order_id: string;
    name: string;
    email: string;
    zone_name?: string | null;
    quantity: number;
    total_formatted: string;
} | null;

type SharedProps = {
    status?: string | null;
    error?: string | null;
};

export default function Show({
    event,
    zones,
    creator_name,
    is_owner,
    age_label,
    sales_not_started,
    sales_ended,
    pending_order,
    jersey_size_availability,
}: {
    event: EventDetail;
    zones: Zone[];
    creator_name: string;
    is_owner: boolean;
    age_label: string;
    sales_not_started: boolean;
    sales_ended: boolean;
    pending_order: PendingOrder;
    jersey_size_availability: Record<string, number>;
}) {
    const page = usePage<SharedProps>();
    const [selectedZoneId, setSelectedZoneId] = useState<number | null>(zones[0]?.id ?? null);
    const [resending, setResending] = useState(false);
    const [extraAttendees, setExtraAttendees] = useState<AdditionalAttendee[]>([]);
    const [nikError, setNikError] = useState('');

    const form = useForm({
        ktp_number: '',
        name: '',
        email: '',
        phone: '',
        gender: '',
        attendee_age: '',
        jersey_size: '',
        zone_id: zones[0]?.id ?? '',
        quantity: 1,
        agree_age: false,
        notes: '',
    });

    const activeZone = zones.find((z) => z.id === selectedZoneId);
    const unitPrice = activeZone ? Number(activeZone.price) : Number(event.ticket_price);
    const jerseySizes: string[] = (() => {
        try {
            const sizes: unknown = JSON.parse(event.jersey_sizes ?? '[]');
            return Array.isArray(sizes) ? sizes.filter((size): size is string => typeof size === 'string') : [];
        } catch {
            return [];
        }
    })();
    const isRunningEvent = event.bib_enabled || /lari|running|marathon|fun run|\b\d+k\b/i.test(
        `${event.title} ${event.tagline ?? ''} ${event.category} ${zones.map((zone) => zone.name).join(' ')}`,
    );
    const totalPrice = unitPrice * Number(form.data.quantity || 1);
    const ageRestricted = !['all', 'kids'].includes(event.age_restriction);
    const closed = event.status !== 'published' || sales_not_started || sales_ended;

    function handleQuantityChange(rawValue: string) {
        const clamped = Math.max(1, Math.min(event.max_tickets_per_order, Number(rawValue || 1)));
        form.setData('quantity', clamped);
        const neededExtra = isRunningEvent ? 0 : Math.max(0, clamped - 1);
        setExtraAttendees((prev) => {
            if (prev.length === neededExtra) return prev;
            if (prev.length > neededExtra) return prev.slice(0, neededExtra);
            const next = [...prev];
            while (next.length < neededExtra) {
                next.push({
                    ktp_number: '',
                    name: '',
                    email: '',
                    phone: '',
                    gender: '',
                    jersey_size: '',
                });
            }
            return next;
        });
    }

    function updateExtraAttendee(index: number, field: keyof AdditionalAttendee, value: string) {
        setExtraAttendees((prev) =>
            prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
        );
    }

    function submitBooking(e: FormEvent) {
        e.preventDefault();
        setNikError('');
        const effectiveQuantity = isRunningEvent ? 1 : Number(form.data.quantity || 1);
        const allNiks = [
            form.data.ktp_number.trim(),
            ...(effectiveQuantity > 1
                ? extraAttendees.slice(0, effectiveQuantity - 1).map((a) => a.ktp_number.trim())
                : []),
        ].filter(Boolean);
        if (new Set(allNiks).size !== allNiks.length) {
            setNikError('Nomor KTP (NIK) setiap peserta harus berbeda.');
            return;
        }
        const serializedAttendees =
            effectiveQuantity > 1
                ? JSON.stringify(
                    extraAttendees.slice(0, effectiveQuantity - 1).map((a) => ({
                        ktp_number: a.ktp_number || null,
                        name: a.name,
                        email: a.email || null,
                        phone: a.phone || null,
                        gender: a.gender || null,
                        jersey_size: a.jersey_size || null,
                    })),
                )
                : null;
        form.transform((data) => ({
            ...data,
            zone_id: selectedZoneId,
            quantity: effectiveQuantity,
            attendee_age: data.attendee_age ? Number(data.attendee_age) : null,
            ktp_number: data.ktp_number || null,
            gender: data.gender || null,
            jersey_size: data.jersey_size || null,
            attendees_json: serializedAttendees,
        }));
        form.post(`/events/${event.slug}/register`);
    }

    function resendPaymentLink(e: FormEvent) {
        e.preventDefault();
        if (!pending_order) return;
        setResending(true);
        router.post(
            `/events/${event.slug}/payment/${pending_order.order_id}/resend`,
            { email: pending_order.email },
            { onFinish: () => setResending(false) },
        );
    }

    const busy = form.processing || resending;

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`${event.title} - petcah.`} />

            {/* Full-screen blocking loading overlay during email / Snap processing */}
            {busy && (
                <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/75 px-4 text-center text-white backdrop-blur-sm">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/25 border-t-[#C20E2F]" />
                    <p className="mt-4 text-base font-bold">Sedang memproses pesanan & mengirim email...</p>
                    <p className="mt-1 max-w-sm text-xs text-slate-200">
                        Mohon tunggu sebentar dan jangan menekan tombol ulang agar pesanan tidak ganda.
                    </p>
                </div>
            )}

            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
                    <Link href="/events" className="text-xs font-bold text-[#C20E2F] hover:underline">
                        ← Semua Event
                    </Link>
                    {is_owner && (
                        <div className="flex gap-3 text-xs font-semibold">
                            <Link href={`/events/${event.slug}/edit`} className="rounded-lg border border-slate-200 px-3 py-1.5 hover:border-rose-300">
                                Edit Event
                            </Link>
                            <Link href={`/events/${event.slug}/attendees`} className="rounded-lg bg-slate-900 px-3 py-1.5 text-white">
                                Daftar Peserta
                            </Link>
                            <Link href={`/events/${event.slug}/promos`} className="rounded-lg border border-rose-200 px-3 py-1.5 text-[#C20E2F]">
                                Kode Promo
                            </Link>
                        </div>
                    )}
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                {(page.props.status || page.props.error) && (
                    <div className="mb-6 space-y-2">
                        {page.props.status && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                                {page.props.status}
                            </div>
                        )}
                        {page.props.error && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                                {page.props.error}
                            </div>
                        )}
                    </div>
                )}

                <div className="grid gap-8 lg:grid-cols-[1.3fr_0.95fr]">
                    {/* Left Column: Banner + Details */}
                    <div className="space-y-6">
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="relative h-64 w-full bg-slate-100 sm:h-80">
                                {event.banner_url ? (
                                    <img src={event.banner_url} alt={event.title} className="h-full w-full object-cover" />
                                ) : (
                                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-rose-600 via-[#C20E2F] to-slate-900 p-8 text-center text-2xl font-extrabold text-white">
                                        {event.title}
                                    </div>
                                )}
                            </div>
                            <div className="p-6 sm:p-8">
                                <div className="flex flex-wrap gap-2 text-xs font-bold">
                                    <span className="rounded-full bg-rose-50 px-3 py-1 text-[#C20E2F]">{event.category}</span>
                                    <span className="rounded-full bg-slate-900 px-3 py-1 text-white">{age_label}</span>
                                    <span className="rounded-full bg-slate-100 px-3 py-1 uppercase text-slate-700">{event.event_type}</span>
                                    {event.require_id_verification && (
                                        <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">Wajib KTP saat Check-in</span>
                                    )}
                                </div>
                                <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{event.title}</h1>
                                {event.tagline && <p className="mt-2 text-sm font-medium text-slate-600">{event.tagline}</p>}

                                <div className="mt-6 grid gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs font-semibold uppercase text-slate-400">Waktu Mulai</p>
                                        <p className="mt-1 font-semibold text-slate-900">{formatDateTime(event.starts_at)}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold uppercase text-slate-400">Lokasi / Venue</p>
                                        <p className="mt-1 font-semibold text-slate-900">
                                            {[event.venue_name, event.city, event.location].filter(Boolean).join(', ') || 'Online Event'}
                                        </p>
                                        {event.maps_url && (
                                            <a href={event.maps_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-[#C20E2F] underline">
                                                Buka Google Maps ↗
                                            </a>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold uppercase text-slate-400">Penyelenggara</p>
                                        <p className="mt-1 font-semibold text-slate-900">{event.organizer_name || creator_name}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-semibold uppercase text-slate-400">Kebijakan Tiket</p>
                                        <p className="mt-1 font-semibold text-slate-900">
                                            {event.is_refundable ? 'Bisa Refund' : 'Non-refundable'} · Maks {event.max_tickets_per_order} tiket/order
                                        </p>
                                    </div>
                                </div>

                                {event.description && (
                                    <div className="mt-6 border-t border-slate-100 pt-6">
                                        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Deskripsi</h2>
                                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{event.description}</p>
                                    </div>
                                )}

                                {event.terms_conditions && (
                                    <div className="mt-6 border-t border-slate-100 pt-6">
                                        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Syarat & Ketentuan</h2>
                                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600">{event.terms_conditions}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Email-Only Pending Notice OR Ticket Checkout Form */}
                    <div className="h-fit lg:sticky lg:top-8">
                        {pending_order ? (
                            <section className="rounded-2xl border border-rose-200 bg-white p-6 shadow-md">
                                <span className="inline-block rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-[#C20E2F]">
                                    Menunggu Pembayaran via Email
                                </span>
                                <h2 className="mt-3 text-xl font-extrabold text-slate-900">
                                    Cek Email Anda untuk Melanjutkan Pembayaran
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                                    Demi keamanan, tautan pembayaran hanya dikirim ke email{' '}
                                    <strong className="text-slate-900">{pending_order.email}</strong> dan tidak dibuka di halaman publik ini.
                                </p>

                                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                                    <p className="flex justify-between">
                                        <span className="text-slate-500">Kode Order</span>
                                        <span className="font-mono font-bold">{pending_order.order_id}</span>
                                    </p>
                                    <p className="mt-2 flex justify-between">
                                        <span className="text-slate-500">Kategori</span>
                                        <span className="font-semibold">{pending_order.zone_name || 'Reguler'} ({pending_order.quantity}x)</span>
                                    </p>
                                    <p className="mt-2 flex justify-between">
                                        <span className="text-slate-500">Total</span>
                                        <span className="font-extrabold text-[#C20E2F]">{pending_order.total_formatted}</span>
                                    </p>
                                </div>

                                <form onSubmit={resendPaymentLink} className="mt-5 space-y-3">
                                    <button
                                        type="submit"
                                        disabled={resending}
                                        className="w-full rounded-xl bg-[#C20E2F] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#a00b26]"
                                    >
                                        Kirim Ulang Tautan Pembayaran ke Email
                                    </button>
                                    <Link
                                        href={`/events/${event.slug}?new_order=1`}
                                        className="block w-full rounded-xl border border-slate-200 px-4 py-3 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        Buat Pemesanan Baru / Ganti Email
                                    </Link>
                                </form>
                            </section>
                        ) : (
                            <form onSubmit={submitBooking} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
                                <h2 className="text-lg font-extrabold text-slate-900">Pesan Tiket Event</h2>
                                {closed && (
                                    <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                                        {sales_not_started
                                            ? 'Penjualan tiket belum dibuka.'
                                            : sales_ended
                                                ? 'Penjualan tiket sudah berakhir.'
                                                : 'Pendaftaran event sedang ditutup.'}
                                    </div>
                                )}

                                {zones.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        <p className="text-xs font-bold uppercase text-slate-500">Pilih Zona / Kategori</p>
                                        {zones.map((z) => {
                                            const full = z.capacity !== null && z.capacity !== undefined && z.registered_count >= z.capacity;
                                            return (
                                                <button
                                                    key={z.id}
                                                    type="button"
                                                    disabled={full}
                                                    onClick={() => setSelectedZoneId(z.id)}
                                                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${selectedZoneId === z.id
                                                        ? 'border-[#C20E2F] bg-rose-50/70'
                                                        : 'border-slate-200 hover:border-rose-200'
                                                        } disabled:opacity-50`}
                                                >
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900">{z.name}</p>
                                                        <p className="text-xs text-slate-500">
                                                            {z.seating_type} · {z.capacity ? `Sisa ${Math.max(0, z.capacity - z.registered_count)}` : 'Kuota bebas'}
                                                        </p>
                                                    </div>
                                                    <span className="font-extrabold text-[#C20E2F]">
                                                        {Number(z.price) <= 0 ? 'Gratis' : formatIDR(z.price)}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {event.bib_enabled && (
                                    <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs font-semibold text-sky-900">
                                        Nomor BIB peserta dibuat otomatis untuk setiap tiket setelah pendaftaran
                                        dikonfirmasi. Event ini menerima 1 peserta per pendaftaran.
                                    </div>
                                )}

                                <div className="mt-5 space-y-3.5">
                                    {nikError && (
                                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                                            {nikError}
                                        </div>
                                    )}
                                    <label className="block text-xs font-semibold text-slate-700">
                                        No. KTP (NIK) *
                                        <input
                                            required
                                            type="text"
                                            inputMode="numeric"
                                            pattern="\d{16}"
                                            minLength={16}
                                            maxLength={16}
                                            placeholder="16 digit NIK sesuai KTP"
                                            disabled={closed}
                                            value={form.data.ktp_number}
                                            onChange={(e) =>
                                                form.setData('ktp_number', e.target.value.replace(/\D/g, '').slice(0, 16))
                                            }
                                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                        />
                                    </label>
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Nama Lengkap *
                                        <input
                                            required
                                            disabled={closed}
                                            value={form.data.name}
                                            onChange={(e) => form.setData('name', e.target.value)}
                                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                        />
                                    </label>
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Email Penerima E-Ticket *
                                        <input
                                            required
                                            type="email"
                                            disabled={closed}
                                            value={form.data.email}
                                            onChange={(e) => form.setData('email', e.target.value)}
                                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                        />
                                    </label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            No. WhatsApp
                                            <input
                                                disabled={closed}
                                                value={form.data.phone}
                                                onChange={(e) => form.setData('phone', e.target.value)}
                                                className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                            />
                                        </label>
                                        {isRunningEvent ? (
                                            <div>
                                                <span className="text-xs font-semibold text-slate-700">Jumlah Tiket</span>
                                                <p className="mt-2 text-sm font-bold text-slate-900">1 tiket</p>
                                            </div>
                                        ) : (
                                            <label className="block text-xs font-semibold text-slate-700">
                                                Jumlah Tiket
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={event.max_tickets_per_order}
                                                    disabled={closed}
                                                    value={form.data.quantity}
                                                    onChange={(e) => handleQuantityChange(e.target.value)}
                                                    className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                                />
                                            </label>
                                        )}
                                    </div>

                                    <fieldset className="block text-xs font-semibold text-slate-700">
                                        <legend className="mb-1.5">Jenis Kelamin *</legend>
                                        <div className="grid grid-cols-2 gap-3">
                                            {[
                                                { value: 'pria', label: 'Pria' },
                                                { value: 'wanita', label: 'Wanita' },
                                            ].map((option) => (
                                                <label
                                                    key={option.value}
                                                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${form.data.gender === option.value
                                                            ? 'border-[#C20E2F] bg-rose-50 text-slate-900'
                                                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                                        }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="gender"
                                                        required
                                                        disabled={closed}
                                                        value={option.value}
                                                        checked={form.data.gender === option.value}
                                                        onChange={(e) => form.setData('gender', e.target.value)}
                                                        className="h-4 w-4 accent-[#C20E2F]"
                                                    />
                                                    <span>{option.label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    {event.jersey_image_url && (
                                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                            <p className="mb-2 text-xs font-semibold text-slate-700">Foto Jersey</p>
                                            <img
                                                src={event.jersey_image_url}
                                                alt={`Jersey ${event.title}`}
                                                className="max-h-48 w-full rounded-lg object-contain bg-white"
                                            />
                                        </div>
                                    )}

                                    {event.jersey_size_selection_enabled && jerseySizes.length > 0 && (
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Ukuran Jersey (Tidak Wajib)
                                            <select
                                                disabled={closed}
                                                value={form.data.jersey_size}
                                                onChange={(e) => form.setData('jersey_size', e.target.value)}
                                                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                            >
                                                <option value="">Pilih ukuran (opsional)</option>
                                                {jerseySizes.map((size) => (
                                                    <option key={size} value={size} disabled={(jersey_size_availability[size] ?? 0) <= 0}>
                                                        {size} · tersedia {jersey_size_availability[size] ?? 0}
                                                    </option>
                                                ))}
                                            </select>
                                            <span className="mt-1 block font-normal text-slate-500">Jumlah yang ditampilkan adalah stok tersisa.</span>
                                        </label>
                                    )}

                                    {!isRunningEvent && extraAttendees.map((attendee, idx) => (
                                        <div
                                            key={idx}
                                            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                                        >
                                            <p className="text-xs font-bold text-slate-800">
                                                Data Peserta Tiket #{idx + 2}
                                            </p>
                                            <label className="block text-xs font-semibold text-slate-700">
                                                No. KTP (NIK) *
                                                <input
                                                    required
                                                    type="text"
                                                    inputMode="numeric"
                                                    pattern="\d{16}"
                                                    minLength={16}
                                                    maxLength={16}
                                                    placeholder="16 digit NIK sesuai KTP"
                                                    disabled={closed}
                                                    value={attendee.ktp_number}
                                                    onChange={(e) =>
                                                        updateExtraAttendee(
                                                            idx,
                                                            'ktp_number',
                                                            e.target.value.replace(/\D/g, '').slice(0, 16),
                                                        )
                                                    }
                                                    className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                                />
                                            </label>
                                            <label className="block text-xs font-semibold text-slate-700">
                                                Nama Lengkap *
                                                <input
                                                    required
                                                    disabled={closed}
                                                    value={attendee.name}
                                                    onChange={(e) => updateExtraAttendee(idx, 'name', e.target.value)}
                                                    className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                                />
                                            </label>
                                            <div className="grid grid-cols-2 gap-3">
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    Email (Opsional)
                                                    <input
                                                        type="email"
                                                        disabled={closed}
                                                        value={attendee.email}
                                                        onChange={(e) => updateExtraAttendee(idx, 'email', e.target.value)}
                                                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                                    />
                                                </label>
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    No. WhatsApp (Opsional)
                                                    <input
                                                        disabled={closed}
                                                        value={attendee.phone}
                                                        onChange={(e) => updateExtraAttendee(idx, 'phone', e.target.value)}
                                                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                                    />
                                                </label>
                                            </div>
                                            <fieldset className="block text-xs font-semibold text-slate-700">
                                                <legend className="mb-1.5">Jenis Kelamin *</legend>
                                                <div className="grid grid-cols-2 gap-3">
                                                    {[
                                                        { value: 'pria', label: 'Pria' },
                                                        { value: 'wanita', label: 'Wanita' },
                                                    ].map((option) => (
                                                        <label
                                                            key={option.value}
                                                            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${attendee.gender === option.value
                                                                    ? 'border-[#C20E2F] bg-rose-50 text-slate-900'
                                                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                                                }`}
                                                        >
                                                            <input
                                                                type="radio"
                                                                name={`gender-${idx + 2}`}
                                                                required
                                                                disabled={closed}
                                                                value={option.value}
                                                                checked={attendee.gender === option.value}
                                                                onChange={(e) =>
                                                                    updateExtraAttendee(idx, 'gender', e.target.value)
                                                                }
                                                                className="h-4 w-4 accent-[#C20E2F]"
                                                            />
                                                            <span>{option.label}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </fieldset>
                                            {event.jersey_size_selection_enabled && jerseySizes.length > 0 && (
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    Ukuran Jersey (Tidak Wajib)
                                                    <select
                                                        disabled={closed}
                                                        value={attendee.jersey_size}
                                                        onChange={(e) =>
                                                            updateExtraAttendee(idx, 'jersey_size', e.target.value)
                                                        }
                                                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                                    >
                                                        <option value="">Pilih ukuran (opsional)</option>
                                                        {jerseySizes.map((size) => (
                                                            <option
                                                                key={size}
                                                                value={size}
                                                                disabled={(jersey_size_availability[size] ?? 0) <= 0}
                                                            >
                                                                {size} · tersedia {jersey_size_availability[size] ?? 0}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                            )}
                                        </div>
                                    ))}

                                    {ageRestricted && (
                                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                                            <label className="block font-semibold text-amber-900">
                                                Usia Peserta (Batas: {age_label})
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={120}
                                                    value={form.data.attendee_age}
                                                    onChange={(e) => form.setData('attendee_age', e.target.value)}
                                                    className="mt-1 block w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm"
                                                />
                                            </label>
                                            <label className="mt-2 flex items-center gap-2 text-amber-900">
                                                <input
                                                    type="checkbox"
                                                    checked={form.data.agree_age}
                                                    onChange={(e) => form.setData('agree_age', e.target.checked)}
                                                />
                                                Saya menyatakan peserta memenuhi batas usia event ini.
                                            </label>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                                    <span className="text-xs font-semibold text-slate-500">Total Pembayaran</span>
                                    <span className="text-xl font-extrabold text-[#C20E2F]">
                                        {totalPrice <= 0 ? 'Gratis' : formatIDR(totalPrice)}
                                    </span>
                                </div>

                                {Object.values(form.errors).length > 0 && (
                                    <p className="mt-3 text-xs font-medium text-rose-600">{Object.values(form.errors).join(' ')}</p>
                                )}

                                <button
                                    type="submit"
                                    disabled={closed || busy}
                                    className="mt-5 w-full rounded-xl bg-[#C20E2F] px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#a00b26] disabled:opacity-50"
                                >
                                    {totalPrice <= 0 ? 'Daftar & Dapatkan E-Ticket' : 'Kirim Tautan Bayar ke Email'}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
