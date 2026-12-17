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
    account_deletion_at: string | null;
    instagram: string | null;
    tiktok: string | null;
    website: string | null;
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
    const socials = useForm({
        instagram: user.instagram ?? '',
        tiktok: user.tiktok ?? '',
        website: user.website ?? '',
    });
    const accountClosure = useForm({ current_password: '' });
    const cancelClosure = useForm({});

    function saveProfile(e: FormEvent) {
        e.preventDefault();
        profile.put('/settings/profile');
    }
    function saveTheme(e: FormEvent) {
        e.preventDefault();
        theme.put('/settings/theme');
    }
    function saveSocials(e: FormEvent) {
        e.preventDefault();
        socials.put('/settings/social-links');
    }
    function changePassword(e: FormEvent) {
        e.preventDefault();
        password.put('/settings/password', {
            onSuccess: () => password.reset(),
        });
    }
    function closeAccount(e: FormEvent) {
        e.preventDefault();
        if (!window.confirm('Akun dan data terkait akan dihapus permanen setelah masa tunggu 30 hari. Lanjutkan?')) return;
        accountClosure.post('/settings/account/closure', {
            onSuccess: () => accountClosure.reset(),
        });
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Pengaturan Akun - petcah." />
            <DashboardNav />
            <main className="mx-auto max-w-screen-xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <Link href="/dashboard" className="text-xs font-bold text-[#C20E2F] hover:underline">
                        ← Kembali ke Dashboard
                    </Link>
                    <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Pengaturan</h1>
                            <p className="mt-1 text-sm text-slate-600">Kelola akun, keamanan, halaman kreator, dan rekening pencairan Anda.</p>
                        </div>
                        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.email_verified_at ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {user.email_verified_at ? 'Email terverifikasi' : 'Email belum terverifikasi'}
                        </span>
                    </div>
                </header>

                <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
                    <form onSubmit={saveProfile} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">Informasi Akun</h2>
                                <p className="mt-1 text-xs text-slate-500">Perbarui identitas dan kontak akun Anda.</p>
                            </div>
                            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold capitalize text-slate-600">{user.role}</span>
                        </div>
                        <div className="mt-5 flex items-center gap-3 border-b border-slate-100 pb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-lg font-extrabold uppercase text-[#C20E2F]">
                                {user.name.slice(0, 1)}
                            </div>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
                                <p className="truncate text-xs text-slate-500">{user.email}</p>
                            </div>
                        </div>
                        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                                    />
                                    {profile.errors[key] && <span className="mt-1 block text-xs font-medium text-rose-600">{profile.errors[key]}</span>}
                                </label>
                            ))}
                        </div>
                        <button disabled={profile.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a00b26] disabled:cursor-not-allowed disabled:opacity-60">
                            {profile.processing ? 'Menyimpan…' : 'Simpan Profil'}
                        </button>
                    </form>

                    <form onSubmit={changePassword} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Ubah Kata Sandi</h2>
                            <p className="mt-1 text-xs leading-5 text-slate-500">Gunakan kata sandi saat ini untuk mengamankan perubahan.</p>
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
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                                    />
                                    {password.errors[key] && <span className="mt-1 block text-xs font-medium text-rose-600">{password.errors[key]}</span>}
                                </label>
                            ))}
                        </div>
                        <button disabled={password.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a00b26] disabled:cursor-not-allowed disabled:opacity-60">
                            {password.processing ? 'Menyimpan…' : 'Perbarui Kata Sandi'}
                        </button>
                    </form>

                    <form onSubmit={saveTheme} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Tampilan Halaman Kreator</h2>
                            <p className="mt-1 text-xs text-slate-500">Atur tema dan bentuk tombol pada halaman publik Anda.</p>
                        </div>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <label className="text-xs font-semibold text-slate-700">
                                Tema
                                <select value={theme.data.theme} onChange={(e) => theme.setData('theme', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                    <option value="classic">Classic</option>
                                    <option value="midnight">Midnight</option>
                                    <option value="slate">Slate</option>
                                    <option value="custom">Kustom</option>
                                </select>
                            </label>
                            <label className="text-xs font-semibold text-slate-700">
                                Bentuk Tombol
                                <select value={theme.data.button_shape} onChange={(e) => theme.setData('button_shape', e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
                                    <option value="rounded">Membulat</option>
                                    <option value="pill">Pill</option>
                                    <option value="square">Kotak</option>
                                </select>
                            </label>
                            {theme.data.theme === 'custom' && ([
                                ['custom_bg_color', 'Warna Latar'],
                                ['custom_btn_color', 'Warna Tombol'],
                                ['custom_btn_text_color', 'Warna Teks Tombol'],
                            ] as const).map(([key, label]) => (
                                <label key={key} className="text-xs font-semibold text-slate-700">
                                    {label}
                                    <input type="color" value={theme.data[key] || '#111827'} onChange={(e) => theme.setData(key, e.target.value)} className="mt-1.5 block h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1" />
                                </label>
                            ))}
                        </div>
                        <button disabled={theme.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a00b26] disabled:cursor-not-allowed disabled:opacity-60">
                            Simpan Tampilan
                        </button>
                    </form>

                    <form onSubmit={saveSocials} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Media Sosial & Website</h2>
                            <p className="mt-1 text-xs leading-5 text-slate-500">Tautan ini akan ditampilkan di halaman publik kreator Anda.</p>
                        </div>
                        <div className="mt-4 grid gap-4">
                            {([
                                ['instagram', 'Instagram', '@username'],
                                ['tiktok', 'TikTok', '@username'],
                                ['website', 'Website', 'https://contoh.com'],
                            ] as const).map(([key, label, placeholder]) => (
                                <label key={key} className="text-xs font-semibold text-slate-700">
                                    {label}
                                    <input
                                        type="text"
                                        maxLength={key === 'website' ? 2048 : 50}
                                        value={socials.data[key]}
                                        onChange={(e) => socials.setData(key, e.target.value)}
                                        placeholder={placeholder}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#C20E2F] focus:ring-2 focus:ring-rose-100"
                                    />
                                    {socials.errors[key] && <span className="mt-1 block text-xs font-medium text-rose-600">{socials.errors[key]}</span>}
                                </label>
                            ))}
                        </div>
                        <button disabled={socials.processing} className="mt-5 rounded-xl bg-[#C20E2F] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a00b26] disabled:cursor-not-allowed disabled:opacity-60">
                            {socials.processing ? 'Menyimpan…' : 'Simpan Tautan'}
                        </button>
                    </form>

                    <Payments accounts={payment_accounts} />

                    <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
                        <h2 className="text-base font-bold text-rose-800">Tutup Akun</h2>
                        {user.account_deletion_at ? (
                            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                                <p className="text-sm font-semibold text-amber-900">Penghapusan akun sudah dijadwalkan.</p>
                                <p className="mt-1 text-sm text-amber-800">
                                    Akun akan dihapus setelah masa tunggu 30 hari berakhir. Selama masa tunggu ini, akun masih dapat digunakan dan Anda bisa membatalkan permintaan.
                                </p>
                                <p className="mt-2 text-xs text-amber-800">Jadwal penghapusan: {user.account_deletion_at}</p>
                                <button
                                    type="button"
                                    disabled={cancelClosure.processing}
                                    onClick={() => cancelClosure.post('/settings/account/closure/cancel')}
                                    className="mt-4 rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                                >
                                    {cancelClosure.processing ? 'Memproses…' : 'Batalkan Penutupan Akun'}
                                </button>
                            </div>
                        ) : (
                            <>
                                <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                                    Permintaan ini menjadwalkan penghapusan akun 30 hari setelah diajukan. Akun tetap dapat digunakan dan permintaan dapat dibatalkan dari halaman ini selama masa tunggu.
                                    Penghapusan bersifat permanen dan event serta data yang terkait dengan akun dapat ikut terhapus.
                                </p>
                                <form onSubmit={closeAccount} className="mt-4 max-w-md">
                                    <label className="text-xs font-semibold text-slate-700">
                                        Konfirmasi dengan kata sandi saat ini
                                        <input
                                            type="password"
                                            autoComplete="current-password"
                                            required
                                            value={accountClosure.data.current_password}
                                            onChange={(e) => accountClosure.setData('current_password', e.target.value)}
                                            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                                        />
                                        {accountClosure.errors.current_password && (
                                            <span className="mt-1 block text-xs font-medium text-rose-600">{accountClosure.errors.current_password}</span>
                                        )}
                                    </label>
                                    <button
                                        type="submit"
                                        disabled={accountClosure.processing}
                                        className="mt-4 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-60"
                                    >
                                        {accountClosure.processing ? 'Memproses…' : 'Jadwalkan Penutupan Akun'}
                                    </button>
                                </form>
                            </>
                        )}
                    </section>
                </div>
            </main>
        </div>
    );
}
