import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import logo from '../../../images/logo.png';
import '../../../css/auth-source.css';

const copy = {
    id: { title: 'Verifikasi Email', heading: 'Verifikasi email Anda', description: 'Kami telah mengirimkan tautan verifikasi ke alamat email Anda. Silakan cek kotak masuk dan klik tautan untuk mengaktifkan akun Petcah Anda.', registered: 'Email terdaftar', resend: 'Kirim Ulang Tautan Verifikasi', sending: 'Mengirim…', logout: 'Keluar dari Akun', home: 'Kembali ke halaman utama', rights: 'Semua hak dilindungi.' },
    en: { title: 'Email Verification', heading: 'Verify your email', description: "We've sent a verification link to your email address. Please check your inbox and click the link to activate your Petcah account.", registered: 'Registered email', resend: 'Resend Verification Link', sending: 'Sending…', logout: 'Sign Out of Account', home: 'Back to home page', rights: 'All rights reserved.' },
};

export default function VerifyEmail({ email }: { email: string }) {
    const { props } = usePage<{ locale?: string; status?: string }>();
    const locale = props.locale === 'en' ? 'en' : 'id';
    const t = copy[locale];
    const resend = useForm({});
    const logout = useForm({});
    const resendError = Object.values(resend.errors).find((error): error is string => typeof error === 'string');

    function sendAgain(event: FormEvent) {
        event.preventDefault();
        resend.post('/email/verification-notification');
    }

    function signOut(event: FormEvent) {
        event.preventDefault();
        logout.post('/logout');
    }

    return <main className="auth-page">
        <Head title={`Petcah - ${t.title}`}><meta name="robots" content="noindex, nofollow" /></Head>
        <section className="login-container">
            <Link href="/" className="auth-logo"><img src={logo} alt="Petcah" /></Link>
            <header className="auth-heading"><h1>{t.heading}</h1><p>{t.description}</p></header>
            {typeof props.status === 'string' && <div className="auth-notice" role="status">{props.status}</div>}
            <div className="auth-email-box"><span>{t.registered}</span><strong>{email}</strong></div>
            {resendError && <div className="auth-notice error" role="alert">{resendError}</div>}
            <form onSubmit={sendAgain}><button type="submit" className="auth-submit" disabled={resend.processing}>{resend.processing ? t.sending : t.resend}</button></form>
            <form onSubmit={signOut} className="auth-logout"><button type="submit" disabled={logout.processing}>{t.logout}</button></form>
            <p className="auth-back"><Link href="/">{t.home}</Link></p>
            <footer className="auth-footer"><span>© {new Date().getFullYear()} Petcah. {t.rights}</span></footer>
        </section>
    </main>;
}
