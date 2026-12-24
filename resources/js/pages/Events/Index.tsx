import { Head, Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { formatAgeBadge, formatDateTime, formatIDR } from '../../lib/petcah';

type EventItem = {
    id: string;
    public_code: string;
    title: string;
    slug: string;
    tagline?: string;
    category: string;
    event_type: string;
    age_restriction: string;
    min_age?: number | null;
    max_age?: number | null;
    starts_at: string;
    city?: string | null;
    venue_name?: string | null;
    location?: string | null;
    is_free: boolean;
    ticket_price: string | number;
    banner_url?: string | null;
};

type Zone = { id: string; price: string | number };

export default function Index({
    events,
    categories = [],
    zones_map = {},
    selected_category = '',
    search = '',
}: {
    events: EventItem[];
    categories?: string[];
    zones_map?: Record<string, Zone[]>;
    selected_category?: string;
    search?: string;
}) {
    const [term, setTerm] = useState(search);
    const [cat, setCat] = useState(selected_category || 'all');

    function filter(e?: FormEvent, nextCat?: string) {
        e?.preventDefault();
        const c = nextCat ?? cat;
        const params = new URLSearchParams();
        if (c && c !== 'all') params.set('category', c);
        if (term.trim()) params.set('search', term.trim());
        router.get(`/events${params.toString() ? `?${params.toString()}` : ''}`);
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Event Komunitas - petcah." />

            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
                    <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C20E2F]" />
                        <span>petcah.</span>
                    </Link>
                    <div className="flex items-center gap-3 text-sm font-semibold">
                        <Link href="/events/my-events" className="text-slate-600 hover:text-[#C20E2F]">
                            Event Saya
                        </Link>
                        <Link href="/events/create" className="rounded-xl bg-[#C20E2F] px-4 py-2 text-white hover:bg-[#a00b26]">
                            + Buat Event
                        </Link>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#C20E2F]">Event Tickets</p>
                        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                            {search.trim() ? `Hasil pencarian: ${search}` : 'Jelajahi Event Mendatang'}
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                            {search.trim()
                                ? 'Event yang cocok dari seluruh event publik.'
                                : 'Workshop, konser musik, webinar, dan meetup komunitas dengan konfirmasi e-ticket instan.'}
                        </p>
                    </div>
                    <form onSubmit={(e) => filter(e)} className="flex gap-2">
                        <input
                            type="text"
                            value={term}
                            onChange={(e) => setTerm(e.target.value)}
                            placeholder="Cari judul, kota, kategori..."
                            className="w-60 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:border-[#C20E2F]"
                        />
                        <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                            Cari
                        </button>
                    </form>
                </div>

                <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
                    <button
                        type="button"
                        onClick={() => {
                            setCat('all');
                            filter(undefined, 'all');
                        }}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${cat === 'all' || !cat
                            ? 'bg-[#C20E2F] text-white'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-rose-300'
                            }`}
                    >
                        Kategori
                    </button>
                    {categories.map((c) => (
                        <button
                            key={c}
                            type="button"
                            onClick={() => {
                                setCat(c);
                                filter(undefined, c);
                            }}
                            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${cat === c
                                ? 'bg-[#C20E2F] text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:border-rose-300'
                                }`}
                        >
                            {c}
                        </button>
                    ))}
                </div>

                {events.length === 0 ? (
                    <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                        Belum ada event yang cocok dengan pencarian Anda.
                    </div>
                ) : (
                    <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {events.map((ev) => {
                            const zones = zones_map[String(ev.id)] ?? [];
                            const minPrice =
                                zones.length > 0
                                    ? Math.min(...zones.map((z) => Number(z.price)))
                                    : Number(ev.ticket_price);
                            return (
                                <Link
                                    key={ev.id}
                                    href={`/events/${ev.public_code}/${ev.slug}`}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-rose-300"
                                >
                                    <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                                        {ev.banner_url ? (
                                            <img src={ev.banner_url} alt={ev.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-600 via-[#C20E2F] to-slate-900 p-6 text-center text-lg font-extrabold text-white">
                                                {ev.title}
                                            </div>
                                        )}
                                        <div className="absolute left-3 top-3 flex gap-1.5">
                                            <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#C20E2F]">
                                                {ev.category}
                                            </span>
                                            <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                                {formatAgeBadge(ev.age_restriction, ev.min_age, ev.max_age)}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex flex-1 flex-col p-5">
                                        <p className="text-xs font-medium text-slate-500">
                                            {formatDateTime(ev.starts_at)} · <span className="uppercase">{ev.event_type}</span>
                                        </p>
                                        <h2 className="mt-2 line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-[#C20E2F]">
                                            {ev.title}
                                        </h2>
                                        {(ev.venue_name || ev.city || ev.location) && (
                                            <p className="mt-1 text-xs text-slate-500">
                                                {[ev.venue_name, ev.city ?? ev.location].filter(Boolean).join(' · ')}
                                            </p>
                                        )}
                                        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                                            <span className="text-base font-extrabold text-[#C20E2F]">
                                                {minPrice <= 0 ? 'Gratis' : `${zones.length > 1 ? 'Mulai ' : ''}${formatIDR(minPrice)}`}
                                            </span>
                                            <span className="text-xs font-semibold text-slate-600 group-hover:text-[#C20E2F]">
                                                Detail & Tiket →
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
}
