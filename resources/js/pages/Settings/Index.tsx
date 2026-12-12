import { Head, Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import DashboardNav from '../DashboardNav';
import Payments from './Payments';

type User = {
    name: string;
    email: string;
    role: string;
    email_verified_at: string | null;
    creator: string | null;
    whatsapp: string | null;
    theme: string;
    button_shape: string;
    custom_bg_color: string | null;
    custom_btn_color: string | null;
    custom_btn_text_color: string | null;
};
type Account = { account_type: string; provider: string | null; account_identifier: string; account_name: string | null };

export default function Settings({ user, payment_accounts = [] }: { user: User; payment_accounts?: Account[] }) {
    const profile = useForm({ name: user.name, email: user.email, creator: user.creator ?? '', whatsapp: user.whatsapp ?? '' });
    const password = useForm({ current_password: '', password: '', password_confirmation: '' });
    const theme = useForm({
        theme: user.theme || 'classic',
        button_shape: user.button_shape || 'rounded',
        custom_bg_color: user.custom_bg_color ?? '',
        custom_btn_color: user.custom_btn_color ?? '',
        custom_btn_text_color: user.custom_btn_text_color ?? '',
    });

    function saveProfile(e: FormEvent) {
        e.preventDefault();
        profile.put('/settings/profile');
    }
    function saveTheme(e: FormEvent) {
        e.preventDefault();
        theme.put('/settings/theme');
    }
    function changePassword(e: FormEvent) {
        e.preventDefault();
        password.put('/settings/password', {
            onSuccess: () => password.reset(),
        });
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Pengaturan Akun - petcah." />
            <DashboardNav />
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
                <Link href="/dashboard" className="text-xs font-bold text-[#C20E2F] hover:underline">
                    ← Kembali ke Dashboard
                </Link>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Pengaturan Akun & Halaman Kreator</h1>

                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    <form onSubmit={saveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Informasi Akun</h2>
                        <div className="mt-4 flex items-center gap-3 border-b border-slate-100 pb-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-lg font-extrabold uppercase text-[#C20E2F]">
                                {user.name.slice(0, 1)}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
                                <p className="mt-0.5 text-xs text-slate-500">{user.role} · {user.email_verified_at ? 'Email terverifikasi' : 'Email belum terverifikasi'}</p>
                            </div>
                        </div>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            {([
                                ['name', 'Username'],
                                ['email', 'Email'],
                                ['creator', 'Bio Kreator'],
                                ['whatsapp', 'WhatsApp'],
                            ] as const).map(([key, label]) => (
                                <label key={key} className="text-xs font-semibold text-slate-700">
                                    {label}
                                    <input
                                        required={key === 'name' || key === 'email'}
                                        type={key === 'email' ? 'email' : 'text'}
                                        value={profile.data[key]}
                                        onChange={(e) => profile.setData(key, e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                </label>
                            ))}
                        </div>
                        <button disabled={profile.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#a00b26]">
                            Simpan Profil
                        </button>
                    </form>

                    <form onSubmit={changePassword} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Ubah Kata Sandi</h2>
                            <p className="mt-1 text-xs text-slate-500">Gunakan kata sandi saat ini untuk mengamankan perubahan.</p>
                        </div>
                        <div className="mt-4 grid gap-4">
                            {([
                                ['current_password', 'Kata sandi saat ini', 'current-password'],
                                ['password', 'Kata sandi baru', 'new-password'],
                                ['password_confirmation', 'Konfirmasi kata sandi baru', 'new-password'],
                            ] as const).map(([key, label, autoComplete]) => (
                                <label key={key} className="text-xs font-semibold text-slate-700">
                                    {label}
                                    <input
                                        type="password"
                                        autoComplete={autoComplete}
                                        required
                                        value={password.data[key]}
                                        onChange={(e) => password.setData(key, e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                    {password.errors[key] && <span className="mt-1 block text-xs font-medium text-rose-600">{password.errors[key]}</span>}
                                </label>
                            ))}
                        </div>
                        <button disabled={password.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#a00b26]">
                            {password.processing ? 'Menyimpan…' : 'Perbarui Kata Sandi'}
                        </button>
                    </form>

                    <form onSubmit={saveTheme} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-base font-bold text-slate-900">Tampilan Halaman Kreator</h2>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <label className="text-xs font-semibold text-slate-700">
                                Tema
                                <select value={theme.data.theme} onChange={(e) => theme.setData('theme', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                    <option value="classic">Classic</option>
                                    <option value="midnight">Midnight</option>
                                    <option value="slate">Slate</option>
                                    <option value="custom">Custom</option>
                                </select>
                            </label>
                            <label className="text-xs font-semibold text-slate-700">
                                Bentuk Tombol
                                <select value={theme.data.button_shape} onChange={(e) => theme.setData('button_shape', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                    <option value="rounded">Rounded</option>
                                    <option value="pill">Pill</option>
                                    <option value="square">Square</option>
                                </select>
                            </label>
                            {([
                                ['custom_bg_color', 'Warna Latar'],
                                ['custom_btn_color', 'Warna Tombol'],
                                ['custom_btn_text_color', 'Warna Teks Tombol'],
                            ] as const).map(([key, label]) => (
                                <label key={key} className="text-xs font-semibold text-slate-700">
                                    {label}
                                    <input type="color" value={theme.data[key] || '#111827'} onChange={(e) => theme.setData(key, e.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 p-1" />
                                </label>
                            ))}
                        </div>
                        <button disabled={theme.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#a00b26]">
                            Simpan Tampilan
                        </button>
                    </form>

                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="mb-3 text-base font-bold text-slate-900">Metode Pencairan Dana</h2>
                        <Payments accounts={payment_accounts} />
                    </section>
                </div>
            </main>
        </div>
    );
}
