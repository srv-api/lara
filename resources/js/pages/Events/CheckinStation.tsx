import { Head, router, usePage } from '@inertiajs/react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';

type Ticket = {
    id: string;
    name: string;
    ticket_code: string;
    zone_name?: string | null;
    bib_numbers?: string | null;
    quantity: number;
    status: string;
    payment_status: string;
    checked_in_at?: string | null;
};
type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type SharedProps = { status?: string | null; error?: string | null };

export default function CheckinStation({
    event,
    tickets,
}: {
    event: { slug: string; title: string };
    tickets: Ticket[];
}) {
    const page = usePage<SharedProps>();
    const [lookup, setLookup] = useState('');
    const [scanning, setScanning] = useState(false);
    const [cameraMessage, setCameraMessage] = useState('');
    const video = useRef<HTMLVideoElement>(null);
    const ticket = tickets.find((row) => row.ticket_code.toLowerCase() === lookup.trim().toLowerCase());
    const eligible = ticket?.status === 'confirmed' && ['paid', 'free'].includes(ticket.payment_status);

    const acceptScan = useCallback((value: string) => {
        setLookup(value.trim());
        setScanning(false);
    }, []);

    useEffect(() => {
        if (!scanning) return;
        let active = true;
        let stream: MediaStream | undefined;
        let timer = 0;
        const start = async () => {
            const BarcodeDetector = (window as unknown as { BarcodeDetector?: new (options?: { formats: string[] }) => Detector }).BarcodeDetector;
            if (!BarcodeDetector) {
                setCameraMessage('Browser ini belum mendukung scan kamera. Masukkan kode tiket secara manual.');
                return;
            }
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (!active || !video.current) return;
                video.current.srcObject = stream;
                await video.current.play();
                const detector = new BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
                const scan = async () => {
                    if (!active || !video.current) return;
                    try {
                        const value = (await detector.detect(video.current))[0]?.rawValue;
                        if (value) {
                            acceptScan(value);
                            return;
                        }
                    } catch {
                        setCameraMessage('Arahkan barcode tiket ke kamera.');
                    }
                    timer = window.setTimeout(scan, 250);
                };
                scan();
            } catch {
                setCameraMessage('Kamera tidak dapat dibuka. Masukkan kode tiket secara manual.');
            }
        };
        start();
        return () => {
            active = false;
            window.clearTimeout(timer);
            stream?.getTracks().forEach((track) => track.stop());
        };
    }, [scanning, acceptScan]);

    function submitLookup(event: FormEvent) {
        event.preventDefault();
        setLookup((value) => value.trim());
    }

    function bibList(raw?: string | null): string {
        if (!raw) return '';
        try {
            const list = JSON.parse(raw);
            return Array.isArray(list) ? list.join(', ') : '';
        } catch {
            return raw;
        }
    }

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`Mesin Check-in · ${event.title}`} />
            <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
                <div className="mb-7 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C20E2F]">{event.title}</p>
                    <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Periksa tiket peserta</h1>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">Scan barcode pada tiket atau ketik kode tiket untuk memeriksa status kehadiran.</p>
                </div>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                    <label htmlFor="ticket-code" className="text-sm font-semibold text-slate-800">Kode tiket</label>

                    {page.props.status && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{page.props.status}</div>}
                    {page.props.error && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{page.props.error}</div>}

                    <form onSubmit={submitLookup} className="mt-2 flex flex-col gap-3 sm:flex-row">
                        <input id="ticket-code" autoFocus value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Contoh: TKT-AB12CD34EF" className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base outline-none placeholder:font-sans placeholder:text-slate-400 focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100" />
                        <button type="button" onClick={() => { setCameraMessage(''); setScanning((value) => !value); }} className="min-h-12 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">{scanning ? 'Tutup kamera' : 'Scan barcode'}</button>
                    </form>

                    {scanning && <div className="mt-5 grid items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[minmax(0,300px)_1fr]">
                        <video ref={video} muted playsInline className="aspect-video w-full rounded-lg bg-slate-900 object-cover" />
                        <p className="text-sm leading-6 text-slate-600">{cameraMessage || 'Izinkan akses kamera, lalu arahkan barcode tiket ke kamera.'}</p>
                    </div>}

                    {lookup.trim() && <div className={`mt-5 rounded-xl border p-5 sm:p-6 ${!ticket || !eligible ? 'border-rose-200 bg-rose-50' : ticket.checked_in_at ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
                        {!ticket ? <div className="text-center"><p className="text-lg font-bold text-rose-800">Tiket tidak ditemukan</p><p className="mt-1 text-sm text-slate-600">Periksa kode atau pastikan tiket ini untuk event yang benar.</p></div> : <>
                            <div className="flex flex-col items-center text-center">
                                <p className="font-mono text-xs text-slate-500">{ticket.ticket_code}</p><h2 className="mt-2 text-2xl font-bold text-slate-900">{ticket.name}</h2><p className="mt-1 text-sm text-slate-600">{ticket.zone_name || 'Reguler'} · {ticket.quantity} tiket</p>{bibList(ticket.bib_numbers) && <p className="mt-1 font-mono text-sm font-bold text-slate-800">BIB: {bibList(ticket.bib_numbers)}</p>}
                                {ticket.checked_in_at ? <span className="mt-4 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">SUDAH CHECK-IN</span> : eligible ? <span className="mt-4 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">TIKET VALID</span> : <span className="mt-4 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800">BELUM VALID</span>}
                            </div>
                            {ticket.checked_in_at ? <p className="mt-5 border-t border-amber-200 pt-4 text-center text-sm text-amber-900">Kehadiran sudah tercatat. Check-in tidak dapat dibatalkan.</p> : eligible ? <button type="button" onClick={() => router.post(`/events/${event.slug}/attendees/${ticket.id}/check-in?ticket_code=${encodeURIComponent(ticket.ticket_code)}`)} className="mt-5 w-full rounded-xl bg-[#C20E2F] px-5 py-3.5 text-base font-bold text-white hover:bg-rose-800">Konfirmasi Check-in</button> : <p className="mt-5 border-t border-rose-200 pt-4 text-center text-sm text-rose-800">Tiket belum lunas atau belum terkonfirmasi.</p>}
                        </>}
                    </div>}

                    {!lookup.trim() && <div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 text-center"><span className="text-3xl text-slate-300">▦</span><p className="mt-3 text-sm font-semibold text-slate-500">Siap memindai tiket</p><p className="mt-1 text-xs text-slate-400">Hasil verifikasi akan tampil di sini.</p></div>}
                    <p className="mt-4 text-center text-xs text-slate-500">Check-in yang berhasil bersifat permanen.</p>
                </section>
            </div>
        </main>
    );
}
