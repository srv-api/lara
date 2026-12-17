import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import logo from '../../../images/logo.png';
import '../../../css/auth-source.css';

type Copy = {
    title: string; subtitle: string; username: string; usernameHint: string; usernameInvalid: string;
    usernameTaken: string; usernameFree: string; next: string; email: string; password: string;
    passwordPlaceholder: string; back: string; submit: string; processing: string; account: string;
    login: string; rights: string; wait: string;
};
const COPY: Record<'id' | 'en', Copy> = {
    id: { title: 'Buat akun Petcah Anda', subtitle: 'Daftar untuk mulai menggunakan Petcah.', username: 'Pilih username untuk halaman Anda.', usernameHint: 'Hanya huruf kecil dan angka, tanpa spasi atau simbol.', usernameInvalid: 'Username harus terdiri dari 3–30 huruf kecil atau angka.', usernameTaken: 'Username sudah digunakan.', usernameFree: 'Username tersedia', next: 'LANJUTKAN', email: 'Email', password: 'Kata Sandi', passwordPlaceholder: 'Buat kata sandi', back: 'KEMBALI', submit: 'DAFTAR', processing: 'Memproses…', account: 'Sudah punya akun?', login: 'Masuk', rights: 'Semua hak dilindungi.', wait: 'Harap tunggu sebentar.' },
    en: { title: 'Create your Petcah account', subtitle: 'Sign up to start using Petcah.', username: 'Choose a username for your page.', usernameHint: 'Only letters and numbers allowed, no spaces or symbols.', usernameInvalid: 'Username must be 3–30 lowercase letters or numbers.', usernameTaken: 'Username already taken.', usernameFree: 'Username available', next: 'CONTINUE', email: 'Email', password: 'Password', passwordPlaceholder: 'Create a password', back: 'BACK', submit: 'SIGN UP', processing: 'Processing…', account: 'Already have an account?', login: 'Sign in', rights: 'All rights reserved.', wait: 'Please wait a moment.' },
};

export default function Register({ name = '' }: { name?: string }) {
    const { props } = usePage<{ locale?: string }>();
    const locale = props.locale === 'en' ? 'en' : 'id';
    const copy = COPY[locale];
    const form = useForm({ name: name.toLowerCase(), email: '', password: '' });
    const [step, setStep] = useState(1);
    const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
    const [usernameValid, setUsernameValid] = useState<boolean | null>(null);
    const [checking, setChecking] = useState(false);
    const [emailAvailable, setEmailAvailable] = useState<boolean | null>(null);
    const [emailValid, setEmailValid] = useState<boolean | null>(null);
    const [checkingEmail, setCheckingEmail] = useState(false);
    const [emailFormatValid, setEmailFormatValid] = useState<boolean | null>(null);
    const [emailDnsValid, setEmailDnsValid] = useState<boolean | null>(null);
    const [emailCheckFailed, setEmailCheckFailed] = useState(false);
    const [languageOpen, setLanguageOpen] = useState(false);

    useEffect(() => {
        const username = form.data.name;
        if (!/^[a-z0-9]{3,30}$/.test(username)) {
            setUsernameAvailable(null);
            setUsernameValid(null);
            return;
        }
        let cancelled = false;
        const timer = window.setTimeout(() => {
            setChecking(true);
            fetch(`/register/check-username?name=${encodeURIComponent(username)}`)
                .then((response) => response.json())
                .then((data: { available?: boolean; valid?: boolean }) => {
                    if (!cancelled) {
                        setUsernameAvailable(Boolean(data.available));
                        setUsernameValid(Boolean(data.valid));
                    }
                })
                .catch(() => {
                    if (!cancelled) {
                        setUsernameAvailable(null);
                        setUsernameValid(null);
                    }
                })
                .finally(() => { if (!cancelled) setChecking(false); });
        }, 250);
        return () => { cancelled = true; window.clearTimeout(timer); };
    }, [form.data.name]);

    useEffect(() => {
        const email = form.data.email.trim().toLowerCase();
        if (!email) {
            setCheckingEmail(false);
            setEmailAvailable(null);
            setEmailValid(null);
            setEmailFormatValid(null);
            setEmailDnsValid(null);
            setEmailCheckFailed(false);
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
            setCheckingEmail(false);
            setEmailAvailable(null);
            setEmailValid(false);
            setEmailFormatValid(false);
            setEmailDnsValid(null);
            setEmailCheckFailed(false);
            return;
        }
        let cancelled = false;
        const timer = window.setTimeout(() => {
            setCheckingEmail(true);
            fetch(`/register/check-email?email=${encodeURIComponent(email)}`)
                .then((response) => response.json())
                .then((data: { available?: boolean; valid?: boolean; format_valid?: boolean; dns_valid?: boolean }) => {
                    if (!cancelled) {
                        setEmailAvailable(Boolean(data.available));
                        setEmailValid(Boolean(data.valid));
                        setEmailFormatValid(Boolean(data.format_valid));
                        setEmailDnsValid(Boolean(data.dns_valid));
                        setEmailCheckFailed(false);
                    }
                })
                .catch(() => {
                    if (!cancelled) {
                        setEmailAvailable(null);
                        setEmailValid(null);
                        setEmailFormatValid(null);
                        setEmailDnsValid(null);
                        setEmailCheckFailed(true);
                    }
                })
                .finally(() => {
                    if (!cancelled) setCheckingEmail(false);
                });
        }, 250);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [form.data.email]);

    const canRegister =
        Boolean(emailValid) &&
        emailDnsValid === true &&
        emailAvailable !== false &&
        !checkingEmail &&
        form.data.password.length >= 8;

    function submit(event: FormEvent) {
        event.preventDefault();
        if (step === 1) {
            if (usernameAvailable && usernameValid) {
                setStep(2);
                form.clearErrors();
            }
            return;
        }
        if (!canRegister) return;
        form.post('/register');
    }

    function back() {
        setStep(1);
        form.clearErrors();
    }

    const errors = Object.values(form.errors);
    const message = checking ? (locale === 'en' ? 'Checking username…' : 'Memeriksa username…')
        : usernameValid === false ? copy.usernameInvalid
        : usernameAvailable === true ? copy.usernameFree
        : usernameAvailable === false ? copy.usernameTaken : copy.usernameHint;

    const emailMessage = checkingEmail
        ? locale === 'en'
            ? 'Checking email and domain DNS…'
            : 'Memeriksa email dan DNS domain…'
        : emailCheckFailed
          ? locale === 'en'
              ? 'Could not check domain DNS. Please try again.'
              : 'DNS domain gagal diperiksa. Ubah email atau coba lagi.'
          : emailFormatValid === false
          ? locale === 'en'
              ? 'Please enter a valid email address.'
              : 'Format email tidak valid.'
          : emailValid === true && emailAvailable === false
              ? locale === 'en'
                  ? 'Email is already registered.'
                  : 'Email sudah terdaftar.'
              : '';

    return <main className="auth-page">
        <Head title={`Petcah - ${locale === 'en' ? 'Sign Up' : 'Daftar'}`}><meta name="robots" content="noindex, nofollow" /></Head>
        <section className="login-container register-card">
            <Link href="/" className="auth-logo"><img src={logo} alt="Petcah" /></Link>
            <header className="auth-heading"><h1>{copy.title}</h1><p>{copy.subtitle}</p></header>
            {errors.length > 0 && <div className="auth-notice error">{errors[0]}</div>}
            <div className="auth-steps" aria-label={locale === 'en' ? 'Registration steps' : 'Langkah pendaftaran'}><span className={step === 1 ? 'active' : 'done'}>1</span><i className={step === 2 ? 'active' : ''} /><span className={step === 2 ? 'active' : ''}>2</span></div>
            <form onSubmit={submit}>
                {step === 1 ? <div className="auth-step-panel">
                    <label className="auth-field"><span>{copy.username}</span><div className="auth-username"><b>petcah.com/</b><input autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} pattern="[a-z0-9]+" required placeholder="username" value={form.data.name} onChange={(event) => { form.setData('name', event.target.value.toLowerCase().replace(/[^a-z0-9]/g, '')); setUsernameAvailable(null); setUsernameValid(null); }} /></div></label>
                    <p className={`auth-username-status ${usernameAvailable === true ? 'available' : usernameAvailable === false ? 'unavailable' : ''}`}>{message}</p>
                    {form.errors.name && <span className="auth-field-error">{form.errors.name}</span>}
                    <button className="auth-submit" type="submit" disabled={!usernameAvailable || !usernameValid || checking}>{copy.next}</button>
                </div> : <div className="auth-step-panel">
                    <div className="auth-field"><label htmlFor="email">{copy.email}</label><input id="email" type="email" autoComplete="email" required placeholder="nama@email.com" value={form.data.email} onChange={(event) => { form.setData('email', event.target.value); setEmailAvailable(null); setEmailValid(null); setEmailFormatValid(null); setEmailDnsValid(null); setEmailCheckFailed(false); }} />{emailMessage && <p className={`auth-username-status ${emailAvailable === true ? 'available' : emailValid === false || emailAvailable === false || emailCheckFailed ? 'unavailable' : ''}`}>{emailMessage}</p>}{form.errors.email && <span className="auth-field-error">{form.errors.email}</span>}</div>
                    <div className="auth-field"><label htmlFor="password">{copy.password}</label><input id="password" type="password" minLength={8} autoComplete="new-password" required placeholder={copy.passwordPlaceholder} value={form.data.password} onChange={(event) => form.setData('password', event.target.value)} />{form.data.password.length > 0 && form.data.password.length < 8 && <span className="auth-field-error">{locale === 'en' ? 'Password must be at least 8 characters.' : 'Kata sandi minimal 8 karakter.'}</span>}{form.errors.password && <span className="auth-field-error">{form.errors.password}</span>}</div>
                    <div className="auth-step-actions"><button className="auth-secondary" type="button" onClick={back}>{copy.back}</button><button className="auth-submit" type="submit" disabled={form.processing || !canRegister}>{form.processing ? copy.processing : copy.submit}</button></div>
                </div>}
            </form>
            <p className="auth-register">{copy.account} <Link href="/login">{copy.login}</Link></p>
            <footer className="auth-footer"><div className={`auth-language ${languageOpen ? 'active' : ''}`}><button type="button" onClick={() => setLanguageOpen(!languageOpen)}>{locale === 'en' ? '🇬🇧 EN' : '🇮🇩 ID'} <span>⌄</span></button><div className="auth-language-menu"><a href="/language/en">🇬🇧 English</a><a href="/language/id">🇮🇩 Indonesia</a></div></div><span>© {new Date().getFullYear()} Petcah. {copy.rights}</span></footer>
            {form.processing && <div className="auth-loading-overlay" role="status" aria-live="polite"><div className="auth-loading-box"><span className="auth-spinner" /><div><strong>{copy.processing}</strong><span>{copy.wait}</span></div></div></div>}
        </section>
    </main>;
}
