import { Head, Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { formatIDR } from '../../lib/petcah';

declare global {
    interface Window {
        snap?: {
            pay: (
                token: string,
                options: {
                    onSuccess?: () => void;
                    onPending?: () => void;
                    onError?: () => void;
                    onClose?: () => void;
                },
            ) => void;
        };
    }
}

type PaymentProps = {
    event: { public_code: string; slug: string; title: string; starts_at: string; venue_name?: string | null; location?: string | null };
    registration: {
        order_id: string | null;
        name: string;
        email: string;
        zone_name?: string | null;
        quantity: number;
        total_amount: string | number;
        service_fee: string | number;
        payable_amount: string | number;
        ticket_code: string;
        seat_numbers?: string | null;
        bib_numbers?: string | null;
        status: string;
        payment_status: string;
        snap_token?: string | null;
        snap_redirect_url?: string | null;
    };
    client_key: string;
    snap_js_url: string;
    status_url: string;
};

export default function Payment({ event, registration, client_key, snap_js_url, status_url }: PaymentProps) {
    const [paid, setPaid] = useState(registration.payment_status === 'paid' || registration.status === 'confirmed');
    const [ticketCode, setTicketCode] = useState(registration.ticket_code);
    const [seatNumbers, setSeatNumbers] = useState<string>(() => {
        try {
            const parsed = registration.seat_numbers ? JSON.parse(registration.seat_numbers) : [];
            return Array.isArray(parsed) ? parsed.join(', ') : '';
        } catch {
            return '';
        }
    });
    const [bibNumbers, setBibNumbers] = useState<string>(() => {
        try {
            const parsed = registration.bib_numbers ? JSON.parse(registration.bib_numbers) : [];
            return Array.isArray(parsed) ? parsed.join(', ') : '';
        } catch {
            return '';
        }
    });
    const [checking, setChecking] = useState(false);

    useEffect(() => {
        if (!client_key || !snap_js_url || paid) return;
        const script = document.createElement('script');
        script.src = snap_js_url;
        script.setAttribute('data-client-key', client_key);
        script.async = true;
        document.body.appendChild(script);
        return () => {
            document.body.removeChild(script);
        };
    }, [client_key, snap_js_url, paid]);

    async function checkStatus(showOverlay = false) {
        if (showOverlay) setChecking(true);
        try {
            const res = await fetch(status_url);
            const data = await res.json();
            if (data.is_paid) {
                setPaid(true);
                if (data.ticket_code) setTicketCode(data.ticket_code);
                if (data.seat_numbers) {
                    try {
                        const arr = typeof data.seat_numbers === 'string' ? JSON.parse(data.seat_numbers) : data.seat_numbers;
                        if (Array.isArray(arr)) setSeatNumbers(arr.join(', '));
                    } catch {
                        // ignore
                    }
                }
                if (data.bib_numbers) {
                    try {
                        const arr = typeof data.bib_numbers === 'string' ? JSON.parse(data.bib_numbers) : data.bib_numbers;
                        if (Array.isArray(arr)) setBibNumbers(arr.join(', '));
                    } catch {
                        // ignore
                    }
                }
            }
        } finally {
            if (showOverlay) setChecking(false);
        }
    }

    useEffect(() => {
        if (paid) return;
        const timer = window.setInterval(() => void checkStatus(false), 3500);
        return () => window.clearInterval(timer);
    }, [paid, status_url]);

    function openSnap() {
        if (registration.snap_token && window.snap) {
            window.snap.pay(registration.snap_token, {
                onSuccess: () => void checkStatus(true),
                onPending: () => void checkStatus(true),
                onError: () => void checkStatus(false),
            });
            return;
        }
        if (registration.snap_redirect_url) {
            window.location.href = registration.snap_redirect_url;
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
            <Head title={`Pembayaran Tiket ${event.title} - petcah.`} />

            {checking && (
                <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/75 text-white backdrop-blur-sm">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/25 border-t-[#C20E2F]" />
                    <p className="mt-4 text-sm font-bold">Memverifikasi pembayaran...</p>
                </div>
            )}

            <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-md sm:p-8">
                <Link href={`/events/${event.public_code}/${event.slug}`} className="text-xs font-bold text-[#C20E2F] hover:underline">
                    ← Kembali ke Halaman Event
                </Link>

                {paid ? (
                    <div className="mt-6 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">
                            ✓
                        </div>
                        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">E-Ticket Diterbitkan!</h1>
                        <p className="mt-2 text-sm text-slate-600">
                            Pembayaran Anda telah terkonfirmasi untuk <strong>{event.title}</strong>.
                        </p>
                        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-left text-sm">
                            <p className="flex justify-between">
                                <span className="text-slate-600">Kode Tiket</span>
                                <span className="font-mono text-base font-extrabold text-emerald-800">{ticketCode}</span>
                            </p>
                            <p className="mt-2 flex justify-between">
                                <span className="text-slate-600">Peserta</span>
                                <span className="font-semibold">{registration.name}</span>
                            </p>
                            <p className="mt-2 flex justify-between">
                                <span className="text-slate-600">Zona & Qty</span>
                                <span className="font-semibold">{registration.zone_name || 'Reguler'} · {registration.quantity}x</span>
                            </p>
                            {seatNumbers && (
                                <p className="mt-2 flex justify-between">
                                    <span className="text-slate-600">Nomor Kursi</span>
                                    <span className="font-mono font-bold text-slate-900">{seatNumbers}</span>
                                </p>
                            )}
                            {bibNumbers && (
                                <p className="mt-2 flex justify-between">
                                    <span className="text-slate-600">Nomor BIB</span>
                                    <span className="font-mono font-bold text-sky-700">{bibNumbers}</span>
                                </p>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="mt-6">
                        <span className="inline-block rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-[#C20E2F]">
                            Checkout
                        </span>
                        <h1 className="mt-3 text-2xl font-extrabold text-slate-900">{event.title}</h1>
                        <div className="mt-5 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                            <p className="flex justify-between">
                                <span className="text-slate-500">Order ID</span>
                                <span className="font-mono font-bold">{registration.order_id}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-500">Peserta</span>
                                <span className="font-semibold">{registration.name} ({registration.email})</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-500">Tiket</span>
                                <span className="font-semibold">{registration.zone_name || 'Reguler'} ({registration.quantity}x)</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-500">Harga tiket</span>
                                <span className="font-semibold">{formatIDR(registration.total_amount)}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-500">Biaya layanan (3,5%)</span>
                                <span className="font-semibold">{formatIDR(registration.service_fee)}</span>
                            </p>
                            <p className="flex justify-between border-t border-slate-200 pt-2">
                                <span className="font-semibold">Total Pembayaran</span>
                                <span className="text-lg font-extrabold text-[#C20E2F]">
                                    {formatIDR(registration.payable_amount)}
                                </span>
                            </p>
                        </div>

                        <div className="mt-6 space-y-3">
                            <button
                                type="button"
                                onClick={openSnap}
                                className="w-full rounded-xl bg-[#C20E2F] px-5 py-3.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#a00b26]"
                            >
                                Bayar Sekarang
                            </button>
                            <button
                                type="button"
                                onClick={() => void checkStatus(true)}
                                className="w-full rounded-xl border border-slate-200 px-5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                Sudah Bayar? Cek Status Pembayaran
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
