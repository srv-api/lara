import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import logo from '../../../images/logo.png';
import '../../../css/auth-source.css';

const copy = {
    id: { title: 'Verifikasi Email', heading: 'Verifikasi email Anda', description: 'Masukkan kode OTP 4 angka yang kami kirim ke email Anda untuk mengaktifkan akun Petcah. Kode berlaku selama 10 menit.', registered: 'Email terdaftar', code: 'Kode OTP 4 angka', placeholder: 'Masukkan 4 angka', verify: 'Verifikasi Email', verifying: 'Memverifikasi…', resend: 'Kirim Ulang Kode OTP', sending: 'Mengirim…', logout: 'Keluar dari Akun', home: 'Kembali ke halaman utama', rights: 'Semua hak dilindungi.' },
    en: { title: 'Email Verification', heading: 'Verify your email', description: 'Enter the 4-digit OTP we sent to your email to activate your Petcah account. The code expires in 10 minutes.', registered: 'Registered email', code: '4-digit OTP code', placeholder: 'Enter 4 digits', verify: 'Verify Email', verifying: 'Verifying…', resend: 'Resend OTP Code', sending: 'Sending…', logout: 'Sign Out of Account', home: 'Back to home page', rights: 'All rights reserved.' },
};

export default function VerifyEmail({ email }: { email: string }) {
    const { props } = usePage<{ locale?: string; status?: string; error?: string }>();
    const locale = props.locale === 'en' ? 'en' : 'id';
    const t = copy[locale];
    const verify = useForm({ code: '' });
    const resend = useForm({});
    const logout = useForm({});
    const error = Object.values(verify.errors).find((message): message is string => typeof message === 'string')
        ?? Object.values(resend.errors).find((message): message is string => typeof message === 'string');

    function verifyCode(event: FormEvent) {
        event.preventDefault();
        verify.post('/email/verify');
    }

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
        {typeof props.error === 'string' && <div className="auth-notice error" role="alert">{props.error}</div>}
            <div className="auth-email-box"><span>{t.registered}</span><strong>{email}</strong></div>
            {error && <div className="auth-notice error" role="alert">{error}</div>}
            <form onSubmit={verifyCode}>
                <div className="auth-field">
                    <label htmlFor="verification-code">{t.code}</label>
                    <input
                        id="verification-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{4}"
                        maxLength={4}
                        required
                        value={verify.data.code}
                        onChange={(event) => verify.setData('code', event.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder={t.placeholder}
                    />
                </div>
                <button type="submit" className="auth-submit" disabled={verify.processing || verify.data.code.length !== 4}>
                    {verify.processing ? t.verifying : t.verify}
                </button>
            </form>
            <form onSubmit={sendAgain} className="auth-logout"><button type="submit" disabled={resend.processing}>{resend.processing ? t.sending : t.resend}</button></form>
            <form onSubmit={signOut} className="auth-logout"><button type="submit" disabled={logout.processing}>{t.logout}</button></form>
            <p className="auth-back"><Link href="/">{t.home}</Link></p>
            <footer className="auth-footer"><span>© {new Date().getFullYear()} Petcah. {t.rights}</span></footer>
        </section>
    </main>;
}
