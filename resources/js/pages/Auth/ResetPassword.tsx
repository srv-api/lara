import { Head, Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import logo from '../../../images/logo.png';
import '../../../css/auth-source.css';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const form = useForm({ token, email, password: '', password_confirmation: '' });
    function submit(event: FormEvent) { event.preventDefault(); form.post('/reset-password'); }
    return <main className="auth-page"><Head title="Petcah - Buat Kata Sandi Baru"/><section className="login-container"><Link href="/" className="auth-logo"><img src={logo} alt="Petcah"/></Link><header className="auth-heading"><h1>Kata sandi baru</h1><p>Silakan buat kata sandi baru untuk mengamankan akun Petcah Anda kembali.</p></header>{Object.values(form.errors).length>0&&<div className="auth-notice error">{Object.values(form.errors).join(' ')}</div>}<form onSubmit={submit}><input type="hidden" name="token" value={form.data.token}/><div className="auth-field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" required value={form.data.email} onChange={(event)=>form.setData('email',event.target.value)}/></div><div className="auth-field"><label htmlFor="password">Kata Sandi Baru</label><input id="password" type="password" autoComplete="new-password" placeholder="Minimal 8 karakter" required value={form.data.password} onChange={(event)=>form.setData('password',event.target.value)}/></div><div className="auth-field"><label htmlFor="password_confirmation">Konfirmasi Kata Sandi</label><input id="password_confirmation" type="password" autoComplete="new-password" placeholder="Ulangi kata sandi Anda" required value={form.data.password_confirmation} onChange={(event)=>form.setData('password_confirmation',event.target.value)}/></div><button type="submit" className="auth-submit" disabled={form.processing}>{form.processing?'Menyimpan…':'SIMPAN KATA SANDI'}</button></form><AuthFooter/></section></main>;
}
function AuthFooter(){return <footer className="auth-footer"><span>© {new Date().getFullYear()} Petcah. Semua hak dilindungi.</span></footer>}
