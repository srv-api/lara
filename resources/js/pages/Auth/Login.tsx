import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import logo from '../../../images/logo.png';
import '../../../css/auth-source.css';

export default function Login() {
    const page = usePage<{ status?: string | null; error?: string | null }>();
    const form = useForm({ email: '', password: '', remember: false });
    const [showPassword, setShowPassword] = useState(false);
    const [languageOpen, setLanguageOpen] = useState(false);
    const canSubmit = form.data.email.trim().length > 0 && form.data.password.length >= 8;
    function submit(event: FormEvent) {
        event.preventDefault();
        if (!canSubmit) return;
        form.post('/login');
    }
    return (
        <main className="auth-page">
            <Head title="Petcah - Masuk" />
            <section className="login-container">
                <Link href="/" className="auth-logo">
                    <img src={logo} alt="Petcah" />
                </Link>
                <header className="auth-heading">
                    <h1>Selamat datang kembali</h1>
                    <p>Masuk ke akun Petcah Anda untuk melanjutkan.</p>
                </header>
                {page.props.error && (
                    <div className="auth-error" role="alert">
                        {page.props.error}
                    </div>
                )}
                {page.props.status && (
                    <div className="auth-error" role="status">
                        {page.props.status}
                    </div>
                )}
                {form.errors.email && <div className="auth-error">{form.errors.email}</div>}
                <a className="auth-google" href="/auth/google/redirect">
                    <span className="google-g" aria-hidden="true">
                        G
                    </span>
                    <span>Lanjutkan dengan Google</span>
                </a>
                <div className="auth-divider">
                    <span>OR</span>
                </div>
                <form onSubmit={submit}>
                    <div className="auth-field">
                        <label htmlFor="email">Email</label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="nama@email.com"
                            autoComplete="username"
                            autoFocus
                            required
                            value={form.data.email}
                            onChange={(event) => form.setData('email', event.target.value)}
                        />
                        {form.errors.email && <span className="auth-field-error">{form.errors.email}</span>}
                    </div>
                    <div className="auth-field">
                        <label htmlFor="password">Kata Sandi</label>
                        <div className="auth-password">
                            <input
                                id="password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Masukkan kata sandi Anda"
                                autoComplete="current-password"
                                minLength={8}
                                required
                                value={form.data.password}
                                onChange={(event) => form.setData('password', event.target.value)}
                            />
                            <button
                                type="button"
                                aria-label={showPassword ? 'Sembunyikan' : 'Tampilkan'}
                                aria-pressed={showPassword}
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    {showPassword ? (
                                        <>
                                            <path d="M3 3l18 18" />
                                            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                                            <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c7 0 11 7 11 7a17 17 0 0 1-4 4.8" />
                                            <path d="M6.2 6.2C3.5 8 1 12 1 12s4 7 11 7c1 0 2-.2 2.9-.5" />
                                        </>
                                    ) : (
                                        <>
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </>
                                    )}
                                </svg>
                            </button>
                        </div>
                        {form.errors.password && <span className="auth-field-error">{form.errors.password}</span>}
                    </div>
                    <div className="auth-options">
                        <label>
                            <input
                                type="checkbox"
                                checked={form.data.remember}
                                onChange={(event) => form.setData('remember', event.target.checked)}
                            />
                            <span>Ingat saya</span>
                        </label>
                        <Link href="/forgot-password">Lupa kata sandi?</Link>
                    </div>
                    <button className="auth-submit" type="submit" disabled={form.processing || !canSubmit}>
                        {form.processing ? 'Memeriksa…' : 'MASUK'}
                    </button>
                </form>
                <p className="auth-register">
                    Belum punya akun? <Link href="/register">Daftar sekarang</Link>
                </p>
                <footer className="auth-footer">
                    <div className={`auth-language ${languageOpen ? 'active' : ''}`}>
                        <button type="button" onClick={() => setLanguageOpen(!languageOpen)}>
                            🇮🇩 ID <span>⌄</span>
                        </button>
                        <div className="auth-language-menu">
                            <a href="/language/en">🇬🇧 English</a>
                            <a href="/language/id">🇮🇩 Indonesia</a>
                        </div>
                    </div>
                    <span>© {new Date().getFullYear()} Petcah. Semua hak dilindungi.</span>
                </footer>
            </section>
        </main>
    );
}
