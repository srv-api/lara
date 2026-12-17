import { router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

type Account = {
    account_type: string;
    provider: string | null;
    account_identifier: string;
    account_name: string | null;
};

export default function Payments({ accounts }: { accounts: Account[] }) {
    const bank = accounts.find((account) => account.account_type === 'bank');
    const form = useForm({
        bank_name: bank?.provider ?? '',
        bank_account_number: bank?.account_identifier ?? '',
        bank_account_name: bank?.account_name ?? '',
    });

    function saveBank(event: FormEvent) {
        event.preventDefault();
        form.post('/settings/bank');
    }

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 className="text-base font-bold text-slate-900">Rekening pencairan</h2>
                    <p className="mt-1 text-xs text-slate-500">Informasi rekening untuk pencairan dana.</p>
                </div>
                {bank && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Tersimpan</span>}
            </div>
            <form onSubmit={saveBank} className="mt-2">
                {(
                    [
                        ['bank_name', 'Nama bank'],
                        ['bank_account_number', 'Nomor rekening'],
                        ['bank_account_name', 'Nama pemilik rekening'],
                    ] as const
                ).map(([key, label]) => (
                    <label key={key} className="mt-4 block text-xs font-semibold text-slate-700">
                        {label}
                        <input
                            required
                            maxLength={key === 'bank_account_name' ? 255 : key === 'bank_account_number' ? 50 : 100}
                            autoComplete="off"
                            value={form.data[key]}
                            onChange={(event) => form.setData(key, event.target.value)}
                            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                        />
                        {form.errors[key] && <span className="mt-1 block text-xs font-medium text-rose-600">{form.errors[key]}</span>}
                    </label>
                ))}
                <div className="mt-5 flex flex-wrap gap-2">
                    <button
                        disabled={form.processing}
                        className="rounded-xl bg-[#C20E2F] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#a00b26] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {form.processing ? 'Menyimpan…' : bank ? 'Perbarui rekening' : 'Simpan rekening'}
                    </button>
                    {bank && (
                        <button
                            type="button"
                            onClick={() => router.delete('/settings/bank')}
                            className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                        >
                            Hapus
                        </button>
                    )}
                </div>
            </form>
        </section>
    );
}
