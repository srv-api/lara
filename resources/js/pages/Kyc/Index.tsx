import { Head, Link, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';

type Kyc = {
    id: string;
    full_name: string;
    status: string;
    rejection_reason: string | null;
    has_ktp: boolean;
    has_npwp: boolean;
    has_face: boolean;
} | null;

export default function Index({ kyc, is_admin }: { kyc: Kyc; is_admin: boolean }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
    const [cameraError, setCameraError] = useState('');
    const [captureError, setCaptureError] = useState('');
    const [previewUrl, setPreviewUrl] = useState('');
    const form = useForm<{
        full_name: string;
        nik: string;
        ktp_file: File | null;
        npwp_number: string;
        npwp_file: File | null;
        face_file: File | null;
        phone: string;
        address: string;
    }>({
        full_name: kyc?.full_name ?? '',
        nik: '',
        ktp_file: null,
        npwp_number: '',
        npwp_file: null,
        face_file: null,
        phone: '',
        address: '',
    });

    useEffect(() => {
        const video = videoRef.current;
        if (video && cameraStream) {
            video.srcObject = cameraStream;
            void video.play().catch(() => setCameraError('Kamera tidak dapat diputar. Periksa izin kamera browser.'));
        }

        return () => cameraStream?.getTracks().forEach((track) => track.stop());
    }, [cameraStream]);

    useEffect(() => {
        if (!form.data.face_file) {
            setPreviewUrl('');
            return;
        }

        const url = URL.createObjectURL(form.data.face_file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [form.data.face_file]);

    async function openCamera() {
        setCameraError('');
        setCaptureError('');
        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraError('Kamera memerlukan browser yang mendukung akses kamera melalui HTTPS atau localhost.');
            return;
        }

        try {
            setCameraStream(await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: { facingMode: { ideal: 'user' } },
            }));
        } catch {
            setCameraError('Kamera tidak dapat diakses. Izinkan akses kamera pada browser lalu coba lagi.');
        }
    }

    function closeCamera() {
        setCameraStream(null);
    }

    async function takePhoto() {
        const video = videoRef.current;
        if (!video || !video.videoWidth || !video.videoHeight) {
            setCaptureError('Tunggu kamera siap sebelum mengambil foto.');
            return;
        }

        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const context = canvas.getContext('2d');
        if (!context) {
            setCaptureError('Foto gagal dibuat. Silakan coba lagi.');
            return;
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        let blob: Blob | null = null;
        for (const quality of [0.9, 0.82, 0.74, 0.66]) {
            blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
            if (blob && blob.size <= 4 * 1024 * 1024) break;
        }
        if (!blob) {
            setCaptureError('Foto gagal dibuat. Silakan coba lagi.');
            return;
        }
        if (blob.size > 4 * 1024 * 1024) {
            setCaptureError('Ukuran foto masih melebihi 4 MB. Silakan coba ambil foto lagi.');
            return;
        }

        form.setData('face_file', new File([blob], 'selfie.jpg', { type: 'image/jpeg' }));
        setCaptureError('');
        closeCamera();
    }

    function submit(e: FormEvent) {
        e.preventDefault();
        if (!form.data.face_file) {
            setCaptureError('Ambil foto selfie dari kamera terlebih dahulu.');
            return;
        }
        form.post('/kyc');
    }

    const locked = kyc?.status === 'pending' || kyc?.status === 'approved';
    const fileField = (key: 'ktp_file' | 'npwp_file', label: string, accept: string, required: boolean) => (
        <label className="block text-xs font-semibold text-slate-700">
            {label}
            <input
                required={required}
                type="file"
                accept={accept}
                onChange={(e) => form.setData(key, e.target.files?.[0] ?? null)}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#C20E2F] file:px-3 file:py-1.5 file:font-semibold file:text-white"
            />
        </label>
    );

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Verifikasi KYC - petcah." />
            <DashboardNav />
            <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <Link href="/dashboard" className="text-xs font-bold text-[#C20E2F] hover:underline">
                            ← Kembali ke Dashboard
                        </Link>
                        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Verifikasi Identitas (KYC)</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Verifikasi KYC wajib disetujui sebelum penyelenggara dapat menerbitkan event dan melakukan pencairan dana.
                        </p>
                    </div>
                    {is_admin && (
                        <Link href="/kyc/review" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#C20E2F]">
                            Review KYC Admin →
                        </Link>
                    )}
                </div>

                {kyc && (
                    <section className={`mt-6 rounded-2xl border p-5 ${kyc.status === 'approved' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : kyc.status === 'rejected' ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                        <p className="text-xs font-bold uppercase tracking-wider">Status KYC: {kyc.status}</p>
                        {kyc.status === 'rejected' && kyc.rejection_reason && (
                            <p className="mt-2 text-sm">Alasan penolakan: {kyc.rejection_reason}</p>
                        )}
                    </section>
                )}

                <form onSubmit={submit} className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2 sm:p-8">
                    <label className="block text-xs font-semibold text-slate-700">
                        Nama Sesuai KTP
                        <input required maxLength={120} disabled={locked} value={form.data.full_name} onChange={(e) => form.setData('full_name', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-100" />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">
                        NIK (16 Digit)
                        <input required inputMode="numeric" maxLength={16} disabled={locked} value={form.data.nik} onChange={(e) => form.setData('nik', e.target.value.replace(/\D/g, ''))} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-100" />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">
                        Nomor NPWP (15–16 Digit)
                        <input required inputMode="numeric" maxLength={16} disabled={locked} value={form.data.npwp_number} onChange={(e) => form.setData('npwp_number', e.target.value.replace(/\D/g, ''))} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-100" />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">
                        Nomor Telepon
                        <input maxLength={30} disabled={locked} value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-100" />
                    </label>
                    {fileField('ktp_file', 'Foto/Scan KTP · JPG, PNG, PDF maks 4 MB', '.jpg,.jpeg,.png,.webp,.pdf', !kyc?.has_ktp)}
                    {fileField('npwp_file', 'Foto/Scan NPWP · JPG, PNG, PDF maks 4 MB', '.jpg,.jpeg,.png,.webp,.pdf', !kyc?.has_npwp)}
                    <section className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                        <span>Foto Wajah / Selfie · ambil langsung dari kamera, maks 4 MB</span>
                        <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                            {cameraStream ? (
                                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                                    <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-slate-900 object-cover" />
                                    <div className="flex gap-2 sm:flex-col">
                                        <button type="button" onClick={takePhoto} className="rounded-lg bg-[#C20E2F] px-4 py-2 text-xs font-bold text-white">Ambil Foto</button>
                                        <button type="button" onClick={closeCamera} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold">Tutup Kamera</button>
                                    </div>
                                </div>
                            ) : previewUrl ? (
                                <div className="flex flex-wrap items-center gap-3">
                                    <img src={previewUrl} alt="Pratinjau selfie KYC" className="h-28 w-28 rounded-lg object-cover" />
                                    <div>
                                        <p className="text-xs font-semibold text-emerald-700">Foto siap dikirim</p>
                                        <button type="button" onClick={openCamera} disabled={locked} className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-50">Ambil Ulang</button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-xs font-normal text-slate-500">{kyc?.has_face ? 'Selfie sebelumnya tersimpan. Ambil foto baru untuk menggantinya.' : 'Posisikan wajah di depan kamera lalu ambil foto.'}</p>
                                    <button type="button" onClick={openCamera} disabled={locked} className="rounded-lg bg-[#C20E2F] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Buka Kamera</button>
                                </div>
                            )}
                            {cameraError && <p role="alert" className="mt-2 text-xs font-medium text-rose-600">{cameraError}</p>}
                            {captureError && <p role="alert" className="mt-2 text-xs font-medium text-rose-600">{captureError}</p>}
                            {form.errors.face_file && <p role="alert" className="mt-2 text-xs font-medium text-rose-600">{form.errors.face_file}</p>}
                        </div>
                    </section>
                    <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                        Alamat Lengkap
                        <input maxLength={500} disabled={locked} value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-100" />
                    </label>
                    {Object.values(form.errors).length > 0 && (
                        <p className="text-xs font-semibold text-rose-600 sm:col-span-2">{Object.values(form.errors).join(' ')}</p>
                    )}
                    <button
                        disabled={form.processing || locked}
                        className="rounded-xl bg-[#C20E2F] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#a00b26] disabled:opacity-40 sm:col-span-2"
                    >
                        {form.processing ? 'Mengirim Dokumen...' : 'Kirim Pengajuan KYC'}
                    </button>
                </form>
            </main>
        </div>
    );
}
