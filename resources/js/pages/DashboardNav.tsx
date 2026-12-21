import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

type SharedProps = {
    auth?: {
        user?: {
            id: number;
            name: string;
            email: string;
            creator?: string | null;
            role?: string;
        } | null;
        kyc_approved?: boolean;
    };
    status?: string | null;
    error?: string | null;
};

export default function DashboardNav() {
    const page = usePage<SharedProps>();
    const user = page.props.auth?.user;
    const kycApproved = Boolean(page.props.auth?.kyc_approved);
    const url = page.url;
    const [menuOpen, setMenuOpen] = useState(false);

    const navItems = [
        {
            label: 'Dashboard',
            href: '/dashboard',
            match: (p: string) => p === '/dashboard' || p.startsWith('/dashboard/advanced'),
        },
        { label: 'Event', href: '/events/my-events', match: (p: string) => p.startsWith('/events') },
        {
            label: 'Link in Bio',
            href: '/links/create',
            match: (p: string) => p.startsWith('/links') || p.startsWith('/shop'),
        },
    ];

    return (
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
                <div className="flex items-center gap-6 overflow-x-auto">
                    <Link
                        href="/dashboard"
                        className="flex shrink-0 items-center gap-1.5 text-lg font-extrabold tracking-tight text-slate-900"
                    >
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C20E2F]" />
                        <span>petcah.</span>
                    </Link>

                    <nav className="hidden items-center gap-1 md:flex">
                        {navItems.map((item) => {
                            const active = item.match(url);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                                        active
                                            ? 'bg-rose-50 text-[#C20E2F] font-semibold'
                                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setMenuOpen((o) => !o)}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                        >
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C20E2F] text-xs font-bold text-white">
                                {(user?.name ?? 'U').slice(0, 1).toUpperCase()}
                            </span>
                            <span className="max-w-[120px] truncate">{user?.creator || user?.name || 'Akun'}</span>
                            <span className="text-xs text-slate-400">▾</span>
                        </button>

                        {menuOpen && (
                            <div
                                onMouseLeave={() => setMenuOpen(false)}
                                className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-2 shadow-xl"
                            >
                                <div className="border-b border-slate-100 px-4 py-2">
                                    <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
                                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                                </div>
                                <Link
                                    href="/dashboard/advanced"
                                    className="block px-4 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-[#C20E2F]"
                                >
                                    Advanced Dashboard
                                </Link>
                                <Link
                                    href="/events/my-events"
                                    className="block px-4 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-[#C20E2F]"
                                >
                                    My Events
                                </Link>
                                <Link
                                    href="/settings"
                                    className="block px-4 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-[#C20E2F]"
                                >
                                    Setting
                                </Link>
                                <Link
                                    href="/kyc"
                                    className="flex items-center justify-between px-4 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-[#C20E2F]"
                                >
                                    <span>Verifikasi KYC</span>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${kycApproved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                                    >
                                        {kycApproved ? 'Verified' : 'Belum'}
                                    </span>
                                </Link>
                                <Link
                                    href="/bantuan"
                                    className="block px-4 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-[#C20E2F]"
                                >
                                    Tiket Bantuan
                                </Link>
                                {user?.role === 'superadmin' && (
                                    <>
                                        <Link
                                            href="/kyc/review"
                                            className="block px-4 py-2 text-sm font-medium text-[#C20E2F] hover:bg-rose-50"
                                        >
                                            Review KYC Admin
                                        </Link>
                                        <Link
                                            href="/bantuan/admin"
                                            className="block px-4 py-2 text-sm font-medium text-[#C20E2F] hover:bg-rose-50"
                                        >
                                            Tiket Bantuan Admin
                                        </Link>
                                    </>
                                )}
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                    type="button"
                                    onClick={() => router.post('/logout')}
                                    className="block w-full px-4 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                                >
                                    Log Out
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Mobile horizontal nav */}
            <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
                {navItems.map((item) => {
                    const active = item.match(url);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`shrink-0 rounded-lg px-3 py-1 text-xs font-medium ${
                                active ? 'bg-rose-50 text-[#C20E2F] font-semibold' : 'text-slate-600'
                            }`}
                        >
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            {(page.props.status || page.props.error) && (
                <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6 lg:px-8">
                    {page.props.status && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
                            {page.props.status}
                        </div>
                    )}
                    {page.props.error && (
                        <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800">
                            {page.props.error}
                        </div>
                    )}
                </div>
            )}
        </header>
    );
}
