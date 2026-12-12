import { Head, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';

type SharedProps = { status?: string | null; error?: string | null };

export default function RedeemPromo({
    event_title,
    code,
    campaign_name,
    discount_type,
    discount_value,
    used,
}: {
    event_title: string;
    code: string;
    campaign_name: string;
    discount_type: 'percent' | 'fixed';
    discount_value: string;
    used: boolean;
}) {
    const page = usePage<SharedProps>();
    const form = useForm({ name: '', phone: '' });
    const discount = discount_type === 'percent'
        ? `${discount_value}%`
        : `Rp ${Number(discount_value).toLocaleString('id-ID')}`;

    function submit(e: FormEvent) {
        e.preventDefault();
        form.post(`/promo/${code}`);
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-slate-900">
            <Head title={`Klaim promo ${event_title}`} />
            <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
                <div className="inline-flex rounded-full bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#C20E2F]">Promo event</div>
                <h1 className="mt-4 text-2xl font-extrabold">{event_title}</h1>
                <p className="mt-1 text-sm text-slate-500">{campaign_name}</p>
                <div className="mt-5 rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center">
                    <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">Manfaat promo</p>
                    <p className="mt-1 text-3xl font-black text-[#C20E2F]">{discount}</p>
                </div>

                {(page.props.status || page.props.error) && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{page.props.status || page.props.error}</div>}

                {used ? (
                    <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">Kode ini sudah diklaim dan hanya dapat digunakan satu kali.</div>
                ) : (
                    <form onSubmit={submit} className="mt-6 space-y-4">
                        <p className="text-sm leading-relaxed text-slate-600">Isi data peserta untuk mencatat klaim promo. Setelah dikirim, kode ini tidak dapat digunakan kembali.</p>
                        <label className="block text-sm font-semibold">Nama peserta
                            <input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} autoComplete="name" required maxLength={100} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" />
                            {form.errors.name && <span className="mt-1 block text-xs text-rose-600">{form.errors.name}</span>}
                        </label>
                        <label className="block text-sm font-semibold">Nomor WhatsApp
                            <input type="tel" value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} autoComplete="tel" required minLength={8} maxLength={30} placeholder="08xxxxxxxxxx" className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" />
                            {form.errors.phone && <span className="mt-1 block text-xs text-rose-600">{form.errors.phone}</span>}
                        </label>
                        <button disabled={form.processing} className="w-full rounded-xl bg-[#C20E2F] px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-rose-800 disabled:opacity-50">{form.processing ? 'Mencatat klaim…' : 'Klaim promo'}</button>
                    </form>
                )}
                <p className="mt-6 text-center text-[11px] text-slate-400">Kode {code.slice(0, 8).toUpperCase()} · Berlaku satu kali</p>
            </section>
        </main>
    );
}
