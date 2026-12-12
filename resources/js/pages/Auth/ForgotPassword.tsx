import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import logo from '../../../images/logo.png';
import '../../../css/auth-source.css';

export default function ForgotPassword({ status }: { status?: string }) {
    const form = useForm({ email: '' });
    function submit(event: FormEvent) { event.preventDefault(); form.post('/forgot-password'); }
    return <main className="auth-page"><Head title="Petcah - Lupa Kata Sandi"/><section className="login-container"><Link href="/" className="auth-logo"><img src={logo} alt="Petcah"/></Link><header className="auth-heading"><h1>Lupa kata sandi Anda?</h1><p>Masukkan email yang terdaftar di akun Anda. Kami akan mengirimkan tautan untuk membuat kata sandi baru.</p></header>{status && <div className="auth-notice success">{status}</div>}{form.errors.email && <div className="auth-notice error">{form.errors.email}</div>}<form onSubmit={submit}><div className="auth-field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" autoFocus required placeholder="nama@email.com" value={form.data.email} onChange={(event)=>form.setData('email',event.target.value)}/></div><button type="submit" className="auth-submit" disabled={form.processing}>{form.processing?'Mengirim…':'KIRIM TAUTAN RESET'}</button></form><p className="auth-back"><Link href="/login">Kembali ke halaman masuk</Link></p><AuthFooter/></section></main>;
}

function AuthFooter(){const [open,setOpen]=useState(false);return <footer className="auth-footer"><div className={`auth-language ${open?'active':''}`}><button type="button" onClick={()=>setOpen(!open)}>🇮🇩 ID <span>⌄</span></button><div className="auth-language-menu"><a href="/language/en">🇬🇧 English</a><a href="/language/id">🇮🇩 Indonesia</a></div></div><span>© {new Date().getFullYear()} Petcah. Semua hak dilindungi.</span></footer>}
