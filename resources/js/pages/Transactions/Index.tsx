import { Head, Link, router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';
import { formatIDR } from '../../lib/petcah';

type Transaction = {
    id: number;
    transaction_type: string;
    title: string;
    category: string | null;
    amount: number;
    transaction_date: string;
    note: string | null;
};

export default function Index({ transactions, income, expenses }: { transactions: Transaction[]; income: number; expenses: number }) {
    const form = useForm({
        transaction_type: 'income',
        title: '',
        category: '',
        amount: '',
        transaction_date: new Date().toISOString().slice(0, 10),
        note: '',
    });

    function submit(e: FormEvent) {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            amount: Number(data.amount),
            category: data.category || null,
            note: data.note || null,
        }));
        form.post('/dashboard/transactions', { onSuccess: () => form.reset('title', 'category', 'amount', 'note') });
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Laporan Keuangan - petcah." />
            <DashboardNav />
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
                <Link href="/dashboard" className="text-xs font-bold text-[#C20E2F] hover:underline">
                    ← Kembali ke Dashboard
                </Link>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Buku Kas / Ledger Manual</h1>

                <section className="mt-6 grid gap-4 sm:grid-cols-3">
                    {[
                        ['Pemasukan', income, 'text-emerald-700'],
                        ['Pengeluaran', expenses, 'text-amber-700'],
                        ['Saldo Bersih', income - expenses, 'text-[#C20E2F]'],
                    ].map(([label, amt, cls]) => (
                        <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
                            <p className={`mt-2 text-2xl font-extrabold ${cls}`}>{formatIDR(Number(amt))}</p>
                        </div>
                    ))}
                </section>

                <div className="mt-8 grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
                    <form onSubmit={submit} className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Catat Transaksi</h2>
                        <label className="block text-xs font-semibold text-slate-700">
                            Jenis
                            <select value={form.data.transaction_type} onChange={(e) => form.setData('transaction_type', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                <option value="income">Pemasukan</option>
                                <option value="expense">Pengeluaran</option>
                            </select>
                        </label>
                        {([
                            ['title', 'Judul'],
                            ['category', 'Kategori'],
                            ['amount', 'Nominal (Rp)'],
                        ] as const).map(([key, label]) => (
                            <label key={key} className="block text-xs font-semibold text-slate-700">
                                {label}
                                <input required={key !== 'category'} type={key === 'amount' ? 'number' : 'text'} min={key === 'amount' ? 1 : undefined} value={form.data[key]} onChange={(e) => form.setData(key, e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
                            </label>
                        ))}
                        <label className="block text-xs font-semibold text-slate-700">
                            Catatan
                            <textarea rows={3} value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
                        </label>
                        <button disabled={form.processing} className="w-full rounded-xl bg-[#C20E2F] px-4 py-3 text-sm font-bold text-white">
                            Simpan Transaksi
                        </button>
                    </form>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Riwayat Ledger</h2>
                        <div className="mt-4 divide-y divide-slate-100">
                            {transactions.length === 0 ? (
                                <p className="py-6 text-sm text-slate-500">Belum ada transaksi.</p>
                            ) : (
                                transactions.map((item) => (
                                    <article key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                                        <div>
                                            <p className="font-bold text-slate-900">{item.title}</p>
                                            <p className="text-xs text-slate-500">
                                                {item.transaction_date} · {item.category ?? 'Umum'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-4 text-sm">
                                            <span className={`font-bold ${item.transaction_type === 'income' ? 'text-emerald-700' : 'text-amber-700'}`}>
                                                {item.transaction_type === 'income' ? '+' : '−'} {formatIDR(item.amount)}
                                            </span>
                                            <button type="button" onClick={() => router.delete(`/dashboard/transactions/${item.id}`)} className="text-xs font-semibold text-rose-600 hover:underline">
                                                Hapus
                                            </button>
                                        </div>
                                    </article>
                                ))
                            )}
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
}
