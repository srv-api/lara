import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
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

type Creator = { id: number; name: string; creator?: string | null; avatar?: string | null };
type MediaType = 'tebak_gambar' | 'youtube' | 'tiktok' | 'instagram' | 'voice_note';
type Overlay = {
    media_share_enabled: boolean;
    media_share_types: string[];
    headline?: string | null;
    subtext?: string | null;
} | null;
type Payment = {
    amount: number;
    formatted: string;
    statusUrl: string;
    snapToken?: string;
    redirectUrl?: string;
};

const PRESETS = [5000, 10000, 25000, 50000, 100000, 250000];
const MEDIA_OPTIONS: { value: MediaType; label: string }[] = [
    { value: 'tebak_gambar', label: 'Tebak Gambar' },
    { value: 'youtube', label: 'YT/Shorts' },
    { value: 'tiktok', label: 'TikTok' },
    { value: 'instagram', label: 'IG Reels' },
    { value: 'voice_note', label: 'Voice Note' },
];
const PUZZLE_ORDER = [4, 0, 8, 2, 6, 1, 7, 3, 5];

function mediaPreviewUrl(type: MediaType, value: string, start: number, duration: number): string | null {
    try {
        const url = new URL(value);
        const host = url.hostname.toLowerCase().replace(/^www\./, '');
        if (type === 'youtube' && (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be')) {
            const id =
                host === 'youtu.be'
                    ? url.pathname.split('/').filter(Boolean)[0]
                    : (url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1] ?? url.searchParams.get('v'));
            return id && /^[\w-]{11}$/.test(id)
                ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?start=${start}&end=${start + duration}&rel=0`
                : null;
        }
        if (type === 'tiktok' && (host === 'tiktok.com' || host.endsWith('.tiktok.com'))) {
            const id = url.pathname.match(/\/video\/(\d{10,})/)?.[1];
            return id ? `https://www.tiktok.com/embed/v2/${id}` : null;
        }
    } catch {
        return null;
    }
    return null;
}

export default function Show({
    creator,
    overlay,
    client_key,
    snap_js_url,
}: {
    creator: Creator;
    overlay: Overlay;
    client_key: string;
    snap_js_url: string;
}) {
    const { csrf_token } = usePage<{ csrf_token?: string }>().props;
    const slug = creator.creator || creator.name;
    const avatar = creator.avatar && /^https?:\/\//i.test(creator.avatar) ? creator.avatar : null;
    const [donorName, setDonorName] = useState('');
    const [donorEmail, setDonorEmail] = useState('');
    const [amount, setAmount] = useState(10000);
    const [priority, setPriority] = useState(false);
    const [message, setMessage] = useState('');
    const [mediaType, setMediaType] = useState<MediaType | ''>('');
    const [mediaUrl, setMediaUrl] = useState('');
    const [mediaStart, setMediaStart] = useState(14);
    const [mediaFile, setMediaFile] = useState<File | null>(null);
    const [mediaPreview, setMediaPreview] = useState('');
    const [agreeAge, setAgreeAge] = useState(false);
    const [agreeTerms, setAgreeTerms] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [payment, setPayment] = useState<Payment | null>(null);
    const [paymentStatus, setPaymentStatus] = useState('Menunggu pembayaran...');
    const [thankYou, setThankYou] = useState(false);
    const allowedMedia = MEDIA_OPTIONS.filter(({ value }) => overlay?.media_share_types?.includes(value));
    const isUploadMedia = mediaType === 'tebak_gambar' || mediaType === 'voice_note';
    const mediaDuration = Math.min(300, Math.max(1, Math.floor(amount / 100)));
    const embedUrl = mediaType ? mediaPreviewUrl(mediaType, mediaUrl.trim(), mediaStart, mediaDuration) : null;
    const totalAmount = amount + (priority ? 10000 : 0);

    useEffect(() => {
        if (!client_key || !snap_js_url) return;
        if (window.snap) return;
        if (document.querySelector('script[data-petcah-snap]')) return;
        const script = document.createElement('script');
        script.src = snap_js_url;
        script.dataset.petcahSnap = 'true';
        script.dataset.clientKey = client_key;
        script.async = true;
        document.body.appendChild(script);
    }, [client_key, snap_js_url]);

    useEffect(() => {
        if (!mediaFile) {
            setMediaPreview('');
            return;
        }
        const url = URL.createObjectURL(mediaFile);
        setMediaPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [mediaFile, mediaType]);

    useEffect(() => {
        if (!payment || thankYou) return;
        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;
        const check = async () => {
            try {
                const response = await fetch(payment.statusUrl, { headers: { Accept: 'application/json' } });
                if (!response.ok) throw new Error('Tidak dapat memeriksa status pembayaran.');
                const result = (await response.json()) as { status?: string; is_paid?: boolean };
                if (stopped) return;
                if (result.is_paid || result.status === 'settlement' || result.status === 'capture') {
                    setThankYou(true);
                    setPaymentStatus('Pembayaran berhasil.');
                    return;
                }
                if (['expire', 'expired', 'cancel', 'cancelled', 'deny', 'failed'].includes(result.status ?? '')) {
                    setPaymentStatus(
                        'Pembayaran kedaluwarsa atau dibatalkan. Anda dapat kembali dan membuat tip baru.',
                    );
                    return;
                }
            } catch {
                if (!stopped) setPaymentStatus('Status belum diperbarui. Kami akan mencoba memeriksa kembali.');
            }
            if (!stopped) timer = setTimeout(() => void check(), 3000);
        };
        timer = setTimeout(() => void check(), 1500);
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [payment, thankYou]);

    async function submitTip(e: FormEvent) {
        e.preventDefault();
        setLoading(true);
        setErrorMsg('');
        if (!Number.isInteger(amount) || amount < 1000 || amount > (priority ? 9990000 : 10000000)) {
            setErrorMsg(
                priority
                    ? 'Nominal maksimum Rp9.990.000 untuk tip prioritas.'
                    : 'Nominal minimum Rp1.000 dan maksimum Rp10.000.000.',
            );
            setLoading(false);
            return;
        }
        if (mediaType && isUploadMedia && !mediaFile) {
            setErrorMsg('Pilih file media yang ingin dikirim.');
            setLoading(false);
            return;
        }
        if (mediaFile && mediaFile.size > 10 * 1024 * 1024) {
            setErrorMsg('Ukuran media maksimal 10 MB.');
            setLoading(false);
            return;
        }
        if (mediaType && !isUploadMedia && !mediaUrl.trim()) {
            setErrorMsg('Masukkan tautan media.');
            setLoading(false);
            return;
        }
        if (!agreeAge || !agreeTerms) {
            setErrorMsg('Centang pernyataan usia dan persetujuan sebelum melanjutkan.');
            setLoading(false);
            return;
        }

        const body = new FormData();
        body.append('donor_name', donorName.trim());
        body.append('donor_email', donorEmail.trim());
        body.append('amount', String(amount));
        body.append('message', message.trim());
        body.append('priority', String(priority));
        body.append('agree_age', String(agreeAge));
        body.append('agree_terms', String(agreeTerms));
        if (mediaType) {
            body.append('media_share_type', mediaType);
            if (isUploadMedia && mediaFile) body.append('media_file', mediaFile);
            if (!isUploadMedia) body.append('media_share_url', mediaUrl.trim());
            if (mediaType === 'youtube') body.append('media_start_seconds', String(mediaStart));
        }

        try {
            const response = await fetch(`/tip/${encodeURIComponent(slug)}/charge`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    ...(csrf_token ? { 'X-CSRF-TOKEN': csrf_token } : {}),
                },
                body,
            });
            const data = (await response.json()) as {
                success?: boolean;
                message?: string;
                snap_token?: string;
                redirect_url?: string;
                status_url?: string;
                amount?: number;
                formatted?: string;
            };
            if (!response.ok || !data.success) {
                setErrorMsg(data.message || 'Gagal memproses tip. Periksa data lalu coba lagi.');
                return;
            }
            if (!data.status_url || (!data.snap_token && !data.redirect_url)) {
                setErrorMsg('Gateway tidak mengembalikan instruksi pembayaran. Coba kembali beberapa saat lagi.');
                return;
            }

            const nextPayment: Payment = {
                amount: data.amount ?? totalAmount,
                formatted: data.formatted ?? formatIDR(data.amount ?? totalAmount),
                statusUrl: data.status_url,
                snapToken: data.snap_token,
                redirectUrl: data.redirect_url,
            };
            setPayment(nextPayment);
            setPaymentStatus('Menunggu pembayaran...');
            if (nextPayment.snapToken && window.snap) {
                window.snap.pay(nextPayment.snapToken, {
                    onSuccess: () => setPaymentStatus('Pembayaran diterima, memverifikasi status...'),
                    onPending: () => setPaymentStatus('Menunggu pembayaran...'),
                    onError: () => setPaymentStatus('Pembayaran belum berhasil. Coba buka pembayaran kembali.'),
                    onClose: () => setPaymentStatus('Popup ditutup. Anda masih dapat membuka pembayaran kembali.'),
                });
            }
        } catch {
            setErrorMsg('Terjadi kesalahan jaringan saat menghubungi gateway pembayaran.');
        } finally {
            setLoading(false);
        }
    }

    function openPayment() {
        if (payment?.snapToken && window.snap) {
            window.snap.pay(payment.snapToken, {
                onSuccess: () => setPaymentStatus('Pembayaran diterima, memverifikasi status...'),
                onPending: () => setPaymentStatus('Menunggu pembayaran...'),
                onError: () => setPaymentStatus('Pembayaran belum berhasil. Coba kembali.'),
                onClose: () => setPaymentStatus('Popup ditutup. Anda masih dapat membuka pembayaran kembali.'),
            });
        } else if (payment?.redirectUrl) {
            window.open(payment.redirectUrl, '_blank', 'noopener,noreferrer');
        } else {
            setPaymentStatus('Halaman pembayaran belum siap. Muat ulang halaman ini dan coba kembali.');
        }
    }

    function renderMediaFields() {
        if (!mediaType) return null;
        if (mediaType === 'tebak_gambar') {
            return (
                <div className="mt-2 space-y-2">
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
                        className="block w-full rounded-[10px] border border-slate-300 bg-white p-2.5 text-xs"
                    />
                    <p className="text-[11px] font-normal text-slate-500">
                        Unggah gambar JPG, PNG, atau WEBP (maks. 10 MB).
                    </p>
                    {mediaPreview && (
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <p className="mb-1 text-[11px] font-bold">Preview gambar</p>
                                <img
                                    src={mediaPreview}
                                    alt="Pratinjau media share"
                                    className="aspect-square w-full rounded-lg border border-slate-300 object-cover"
                                />
                            </div>
                            <div>
                                <p className="mb-1 text-[11px] font-bold">Puzzle tebakan</p>
                                <div className="grid aspect-square grid-cols-3 gap-0.5 rounded-lg bg-slate-900 p-0.5">
                                    {PUZZLE_ORDER.map((index) => (
                                        <div
                                            key={index}
                                            className="bg-cover"
                                            style={{
                                                backgroundImage: `url("${mediaPreview}")`,
                                                backgroundSize: '300% 300%',
                                                backgroundPosition: `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%`,
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            );
        }
        if (mediaType === 'voice_note') {
            return (
                <div className="mt-2 space-y-2">
                    <input
                        type="file"
                        accept="audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/wav"
                        onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
                        className="block w-full rounded-[10px] border border-slate-300 bg-white p-2.5 text-xs"
                    />
                    <p className="text-[11px] font-normal text-slate-500">
                        Unggah voice note MP3, M4A, WEBM, OGG, atau WAV (maks. 10 MB).
                    </p>
                    {mediaPreview && <audio controls src={mediaPreview} className="w-full" />}
                </div>
            );
        }
        return (
            <div className="mt-2 space-y-2">
                <input
                    type="url"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder={
                        mediaType === 'youtube'
                            ? 'Tempel tautan YouTube'
                            : mediaType === 'tiktok'
                                ? 'Tempel tautan TikTok'
                                : 'Tempel tautan Instagram Reels'
                    }
                    className="block w-full rounded-[10px] border border-slate-300 px-3.5 py-2.5 text-[13px]"
                />
                {mediaType === 'youtube' && (
                    <label className="block text-xs font-semibold text-slate-700">
                        Mulai detik
                        <input
                            type="number"
                            min={0}
                            max={86400}
                            value={mediaStart}
                            onChange={(e) => setMediaStart(Number(e.target.value))}
                            className="mt-1 block w-full rounded-[10px] border border-slate-300 px-3 py-2"
                        />
                        <span className="mt-1 block font-normal text-slate-500">
                            Rp100 / detik · durasi maksimum 300 detik · video diputar mulai detik {mediaStart} hingga{' '}
                            {mediaStart + mediaDuration}.
                        </span>
                    </label>
                )}
                {mediaType === 'tiktok' && (
                    <p className="text-[11px] font-normal text-slate-500">
                        Rp100 / detik · durasi maksimum 300 detik · video diputar hingga {mediaDuration} detik.
                    </p>
                )}
                {embedUrl && (
                    <iframe
                        src={embedUrl}
                        title={`Pratinjau ${mediaType}`}
                        sandbox="allow-scripts allow-same-origin allow-presentation"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className={`w-full rounded-[10px] border-0 bg-slate-950 ${mediaType === 'tiktok' ? 'mx-auto max-w-[325px] aspect-[9/16]' : 'aspect-video'}`}
                    />
                )}
                {mediaType === 'instagram' && (
                    <p className="text-[11px] font-normal text-slate-500">Gunakan tautan publik Instagram Reels.</p>
                )}
            </div>
        );
    }

    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-8 text-slate-900 antialiased sm:py-10">
            <Head title={`Kirim Tip untuk ${creator.name} - petcah`} />
            <div className="w-full max-w-[560px] overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                {!payment && !thankYou && (
                    <>
                        <header className="border-b border-slate-200 px-6 pb-5 pt-7 text-center">
                            {avatar ? (
                                <img
                                    src={avatar}
                                    alt={creator.name}
                                    className="mx-auto mb-3 h-[68px] w-[68px] rounded-full border-2 border-white object-cover shadow-md"
                                />
                            ) : (
                                <div className="mx-auto mb-3 flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#ff0020] text-2xl font-extrabold text-white shadow-md">
                                    {creator.name.slice(0, 1).toUpperCase()}
                                </div>
                            )}
                            <h1 className="text-xl font-black tracking-tight">{creator.name}</h1>
                            {overlay?.headline && (
                                <p className="mt-1 text-sm font-semibold text-slate-600">{overlay.headline}</p>
                            )}
                            {overlay?.subtext && <p className="mt-1 text-xs text-slate-500">{overlay.subtext}</p>}
                        </header>
                        <div className="p-6">
                            <form onSubmit={submitTip} className="space-y-[18px]">
                                <section>
                                    <label className="mb-2 block text-xs font-bold text-slate-700">
                                        Pilih Nominal Tip
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {PRESETS.map((preset) => (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => setAmount(preset)}
                                                className={`rounded-[10px] border px-2 py-2.5 text-xs font-bold transition ${amount === preset ? 'border-[#ff0020] bg-[#ff0020] text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'}`}
                                            >
                                                {formatIDR(preset)}
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        type="number"
                                        min={1000}
                                        max={priority ? 9990000 : 10000000}
                                        step={1000}
                                        required
                                        value={amount}
                                        onChange={(e) => setAmount(Number(e.target.value))}
                                        placeholder="Nominal lainnya (min. 1.000)"
                                        className="mt-2 block w-full rounded-[10px] border border-slate-300 px-3.5 py-2.5 text-[13.5px] font-semibold focus:border-[#ff0020] focus:outline-none focus:ring-2 focus:ring-rose-100"
                                    />
                                </section>
                                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={priority}
                                        onChange={(e) => setPriority(e.target.checked)}
                                        className="mt-0.5 accent-[#ff0020]"
                                    />
                                    <span>
                                        <strong className="text-slate-900">Prioritas +Rp10.000</strong>
                                        <br />
                                        <span className="font-normal">
                                            Tip Anda muncul lebih awal pada overlay dan mendapat badge “Prioritas Bos”.
                                        </span>
                                    </span>
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Nama Pengirim <span className="text-red-500">*</span>
                                    <input
                                        required
                                        maxLength={50}
                                        value={donorName}
                                        onChange={(e) => setDonorName(e.target.value)}
                                        placeholder="Nama atau alias Anda"
                                        className="mt-1 block w-full rounded-[10px] border border-slate-300 px-3.5 py-2.5 text-[13.5px] font-medium focus:border-[#ff0020] focus:outline-none"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Email Anda <span className="font-normal text-slate-500">(opsional)</span>
                                    <input
                                        type="email"
                                        maxLength={100}
                                        value={donorEmail}
                                        onChange={(e) => setDonorEmail(e.target.value)}
                                        placeholder="nama@email.com"
                                        className="mt-1 block w-full rounded-[10px] border border-slate-300 px-3.5 py-2.5 text-[13.5px] font-medium focus:border-[#ff0020] focus:outline-none"
                                    />
                                </label>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Pesan <span className="text-red-500">*</span>
                                    <textarea
                                        required
                                        maxLength={200}
                                        rows={3}
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        placeholder="Tulis pesan untuk kreator..."
                                        className="mt-1 block w-full resize-y rounded-[10px] border border-slate-300 px-3.5 py-2.5 text-[13.5px] font-medium focus:border-[#ff0020] focus:outline-none"
                                    />
                                </label>
                                {overlay?.media_share_enabled && allowedMedia.length > 0 && (
                                    <section className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
                                        <label className="block text-xs font-bold text-[#ff0020]">
                                            Media Share (opsional)
                                            <select
                                                value={mediaType}
                                                onChange={(e) => {
                                                    setMediaType(e.target.value as MediaType | '');
                                                    setMediaUrl('');
                                                    setMediaFile(null);
                                                }}
                                                className="mt-2 block w-full rounded-[10px] border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-800"
                                            >
                                                <option value="">Tanpa Media Share</option>
                                                {allowedMedia.map((option) => (
                                                    <option key={option.value} value={option.value}>
                                                        {option.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        {renderMediaFields()}
                                    </section>
                                )}
                                <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                                    <label className="flex cursor-pointer items-start gap-2.5">
                                        <input
                                            type="checkbox"
                                            checked={agreeAge}
                                            onChange={(e) => setAgreeAge(e.target.checked)}
                                            className="mt-0.5 accent-[#ff0020]"
                                        />
                                        <span>Saya berusia 17 tahun atau lebih.</span>
                                    </label>
                                    <label className="flex cursor-pointer items-start gap-2.5">
                                        <input
                                            type="checkbox"
                                            checked={agreeTerms}
                                            onChange={(e) => setAgreeTerms(e.target.checked)}
                                            className="mt-0.5 accent-[#ff0020]"
                                        />
                                        <span>
                                            Saya memahami bahwa dukungan ini sukarela, tidak dapat dikembalikan, bukan
                                            transaksi komersial, dan tidak digunakan untuk aktivitas ilegal. Saya
                                            menyetujui{' '}
                                            <Link href="/terms" className="font-bold underline" target="_blank">
                                                Syarat &amp; Ketentuan
                                            </Link>
                                            .
                                        </span>
                                    </label>
                                </section>
                                {errorMsg && (
                                    <p
                                        role="alert"
                                        className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700"
                                    >
                                        {errorMsg}
                                    </p>
                                )}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full rounded-[10px] border border-[#ff0020] bg-[#ff0020] px-4 py-3 text-sm font-bold text-white shadow-[0_2px_8px_rgba(255,0,32,0.22)] transition hover:-translate-y-px hover:bg-[#e0001c] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {loading
                                        ? 'Menyiapkan pembayaran...'
                                        : `Lanjut ke Pembayaran · ${formatIDR(totalAmount)}`}
                                </button>
                            </form>
                        </div>
                    </>
                )}

                {payment && !thankYou && (
                    <section className="px-6 py-8 text-center sm:px-8">
                        <h1 className="text-lg font-black">Pembayaran</h1>
                        <p className="mt-2 inline-block rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-1.5 text-[26px] font-black tracking-tight text-[#ff0020]">
                            {payment.formatted}
                        </p>
                        <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
                            Pilih metode pembayaran di Midtrans Snap, seperti QRIS, e-wallet, virtual account, atau
                            kartu.
                        </p>
                        <button
                            type="button"
                            onClick={openPayment}
                            className="mt-5 w-full rounded-[10px] bg-[#ff0020] px-4 py-3 text-sm font-bold text-white hover:bg-[#e0001c]"
                        >
                            Buka Pembayaran
                        </button>
                        {payment.redirectUrl && (
                            <a
                                href={payment.redirectUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-3 block w-full rounded-[10px] border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50"
                            >
                                Buka Halaman Pembayaran
                            </a>
                        )}
                        <p
                            role="status"
                            className="mx-auto mt-4 inline-flex items-center gap-2 rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-[#e0001c]"
                        >
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#ff0020]" />
                            {paymentStatus}
                        </p>
                        {/kedaluwarsa|dibatalkan/i.test(paymentStatus) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setPayment(null);
                                    setPaymentStatus('Menunggu pembayaran...');
                                }}
                                className="mt-4 block w-full bg-transparent py-2 text-xs font-bold text-slate-700 underline"
                            >
                                Kembali ke detail tip
                            </button>
                        )}
                    </section>
                )}
                {thankYou && (
                    <section className="px-6 py-9 text-center sm:px-8">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-green-200 bg-green-50 text-2xl">
                            🎉
                        </div>
                        <h1 className="mt-4 text-[22px] font-black">Pembayaran Berhasil!</h1>
                        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                            Terima kasih <strong className="text-green-700">{donorName}</strong>. Tip sebesar{' '}
                            <strong className="text-green-700">{payment?.formatted}</strong> telah berhasil diterima.
                        </p>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="mt-5 w-full rounded-[10px] bg-[#ff0020] px-4 py-3 text-sm font-bold text-white"
                        >
                            Kirim Tip Lain
                        </button>
                    </section>
                )}
            </div>
            <p className="mt-5 text-center text-xs font-semibold text-slate-400">
                Powered by{' '}
                <Link href="/" className="font-bold text-slate-900 underline hover:text-[#ff0020]">
                    petcah
                </Link>
                {slug ? <span className="sr-only"> · {slug}</span> : null}
            </p>
        </main>
    );
}
