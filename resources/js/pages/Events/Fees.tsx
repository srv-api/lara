import { Head, Link } from '@inertiajs/react';
import DashboardNav from '../DashboardNav';
import { formatIDR } from '../../lib/petcah';

const examples = [100_000];

export default function Fees() {
    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Biaya Layanan Event - petcah." />
            <DashboardNav />

            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
                <Link href="/events/my-events" className="text-sm font-semibold text-[#C20E2F] hover:underline">
                    ← Kembali ke Event Saya
                </Link>

                <header className="mt-6 rounded-3xl bg-slate-950 p-7 text-white sm:p-10">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-300">Informasi Penyelenggara</p>
                    <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Biaya layanan & perhitungan pendapatan</h1>
                    <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-300 sm:text-base">
                        Biaya platform sebesar 3,5% ditambahkan ke pembayaran pelanggan. Nilai ini dihitung dari harga
                        tiket setelah diskon promo, per pesanan.
                    </p>
                </header>

                <section className="mt-6 grid gap-4 md:grid-cols-3">
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-semibold text-slate-500">Biaya platform</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">3,5%</p>
                        <p className="mt-2 text-sm leading-5 text-slate-600">Dibayar pelanggan, di luar harga tiket.</p>
                    </article>
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-semibold text-slate-500">Pendapatan tiket organizer</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">Harga tiket</p>
                        <p className="mt-2 text-sm leading-5 text-slate-600">Dicatat sebesar harga tiket setelah diskon promo.</p>
                    </article>
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <p className="text-sm font-semibold text-slate-500">Biaya minimum</p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">Tidak ada</p>
                        <p className="mt-2 text-sm leading-5 text-slate-600">Biaya platform dihitung langsung sebesar 3,5% dari nilai tiket.</p>
                    </article>
                </section>

                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                    <h2 className="text-xl font-extrabold">Rumus per pesanan</h2>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">1. Nilai tiket</p>
                            <p className="mt-2 text-sm font-bold">Jumlah tiket − diskon promo</p>
                        </div>
                        <div className="rounded-xl bg-rose-50 p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">2. Biaya platform</p>
                            <p className="mt-2 text-sm font-bold text-rose-900">Nilai tiket × 3,5%</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">3. Total pelanggan</p>
                            <p className="mt-2 text-sm font-bold">Nilai tiket + biaya layanan</p>
                        </div>
                    </div>
                    <p className="mt-4 text-xs leading-5 text-slate-500">
                        Perhitungan dibulatkan ke rupiah terdekat. Tidak ada biaya minimum. Untuk tiket gratis, biaya layanan adalah Rp0.
                    </p>
                </section>

                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                    <h2 className="text-xl font-extrabold">Simulasi biaya</h2>
                    <p className="mt-1 text-sm text-slate-600">Contoh satu tiket tanpa diskon promo.</p>
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full min-w-[560px] text-left text-sm">
                            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-3 py-3 font-semibold">Harga tiket</th>
                                    <th className="px-3 py-3 font-semibold">Biaya Platform (3,5%)</th>
                                    <th className="px-3 py-3 text-right font-semibold">Dibayar pelanggan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {examples.map((ticketPrice) => {
                                    const fee = Math.round(ticketPrice * 0.035);
                                    return (
                                        <tr key={ticketPrice}>
                                            <td className="px-3 py-3 font-semibold">{formatIDR(ticketPrice)}</td>
                                            <td className="px-3 py-3">{formatIDR(fee)}</td>
                                            <td className="px-3 py-3 text-right font-bold">{formatIDR(ticketPrice + fee)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-7">
                    <h2 className="text-lg font-extrabold text-amber-950">Yang perlu diketahui</h2>
                    <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-6 text-amber-950/80">
                        <li>Biaya platform dibayar pelanggan dan ditambahkan di luar harga tiket.</li>
                        <li>Nilai tiket organizer dihitung setelah diskon promo; biaya platform tidak mengurangi nilai tersebut.</li>
                        <li>Biaya platform untuk tiket gratis adalah Rp0.</li>
                        <li>Pajak event seperti PB1, jika berlaku, tetap menjadi tanggung jawab penyelenggara.</li>
                    </ul>
                </section>

                <div className="mt-7 flex flex-wrap gap-3">
                    <Link href="/events/create" className="rounded-xl bg-[#C20E2F] px-5 py-3 text-sm font-bold text-white hover:bg-[#a00b26]">
                        Buat Event
                    </Link>
                    <Link href="/events/my-events" className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
                        Kelola Event
                    </Link>
                </div>
            </main>
        </div>
    );
}
