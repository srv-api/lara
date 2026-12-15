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
        <section className="max-w-2xl border border-white/10 bg-[#101215] p-6">
            <div className="flex items-center justify-between">
                <h2 className="font-semibold">Rekening bank</h2>
                {bank && <span className="font-mono text-[10px] text-[#85D7D0]">Tersimpan</span>}
            </div>
            <p className="mt-2 text-xs text-[#9498A0]">Informasi rekening untuk pencairan dana.</p>
            <form onSubmit={saveBank}>
                {(
                    [
                        ['bank_name', 'Nama bank'],
                        ['bank_account_number', 'Nomor rekening'],
                        ['bank_account_name', 'Nama pemilik rekening'],
                    ] as const
                ).map(([key, label]) => (
                    <label key={key} className="mt-4 block text-xs">
                        {label}
                        <input
                            required
                            maxLength={key === 'bank_account_name' ? 255 : key === 'bank_account_number' ? 50 : 100}
                            autoComplete="off"
                            value={form.data[key]}
                            onChange={(event) => form.setData(key, event.target.value)}
                            className="mt-2 block w-full border border-white/15 bg-[#0B0C0E] px-3 py-3 text-sm"
                        />
                    </label>
                ))}
                <div className="mt-4 flex gap-3">
                    <button
                        disabled={form.processing}
                        className="bg-[#85D7D0] px-4 py-2.5 font-mono text-xs font-semibold text-[#0B0C0E] disabled:opacity-50"
                    >
                        {form.processing ? 'Menyimpan…' : bank ? 'Perbarui rekening' : 'Simpan rekening'}
                    </button>
                    {bank && (
                        <button
                            type="button"
                            onClick={() => router.delete('/settings/bank')}
                            className="border border-red-400/30 px-4 py-2.5 font-mono text-xs text-red-300"
                        >
                            Hapus
                        </button>
                    )}
                </div>
            </form>
        </section>
    );
}
