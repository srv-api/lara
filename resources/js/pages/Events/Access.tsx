import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import DashboardNav from '../DashboardNav';

type TeamMember = { id: number; user_id: number; name: string; email: string; role: string; expires_at: string | null };
type Invitation = { id: number; email: string; role: string; status: string; expires_at: string };

const roles = [
    {
        id: 'event_manager',
        name: 'Pengelola',
        description: 'Edit detail event, kelola peserta, ekspor data, dan check-in.',
    },
    {
        id: 'attendee_manager',
        name: 'Pengelola Peserta',
        description: 'Lihat dan ekspor daftar peserta, serta melakukan check-in.',
    },
    {
        id: 'checkin_staff',
        name: 'Petugas Check-in',
        description: 'Lihat data minimum peserta dan melakukan check-in. Tanpa kontak atau ekspor.',
    },
] as const;

export default function Access({
    event,
    team,
    pending,
}: {
    event: { public_code: string; slug: string; title: string };
    team: TeamMember[];
    pending: Invitation[];
}) {
    const [memberEdits, setMemberEdits] = useState<Record<number, { role: string; expires_at: string }>>({});
    const form = useForm<{ email: string; role: (typeof roles)[number]['id']; expires_at: string }>({
        email: '',
        role: 'attendee_manager',
        expires_at: '',
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform((data) => ({ ...data, expires_at: new Date(data.expires_at).toISOString() }));
        form.post(`/events/${eventSlug}/access`, { onSuccess: () => form.reset('email', 'expires_at') });
    }

    const eventSlug = event.slug;

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title={`Akses Tim · ${event.title} - petcah.`} />
            <DashboardNav />
            <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
                <Link href="/events/my-events" className="text-xs font-bold text-[#C20E2F] hover:underline">
                    ← Kembali ke Event Saya
                </Link>
                <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-extrabold tracking-tight">Akses Tim Event</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Atur siapa yang dapat membantu mengelola {event.title}.
                        </p>
                    </div>
                    <Link
                        href={`/events/${event.public_code}/${event.slug}`}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                        Lihat Event
                    </Link>
                </div>

                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="text-base font-bold">Undang anggota</h2>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                        Undang email akun petcah yang sudah terverifikasi, pilih peran dan batas waktu akses. Akses baru
                        aktif setelah anggota menerima undangan dari emailnya.
                    </p>
                    <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2 sm:items-end">
                        <label className="block text-xs font-semibold text-slate-700">
                            Email akun
                            <input
                                type="email"
                                required
                                maxLength={150}
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                placeholder="anggota@email.com"
                            />
                            {form.errors.email && <span className="mt-1 block text-rose-600">{form.errors.email}</span>}
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                            Peran
                            <select
                                value={form.data.role}
                                onChange={(e) => form.setData('role', e.target.value as (typeof roles)[number]['id'])}
                                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                            >
                                {roles.map((role) => (
                                    <option key={role.id} value={role.id}>
                                        {role.name}
                                    </option>
                                ))}
                            </select>
                            {form.errors.role && <span className="mt-1 block text-rose-600">{form.errors.role}</span>}
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                            Akses berlaku sampai
                            <input
                                type="datetime-local"
                                required
                                min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
                                value={form.data.expires_at}
                                onChange={(e) => form.setData('expires_at', e.target.value)}
                                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                            />
                            {form.errors.expires_at && (
                                <span className="mt-1 block text-rose-600">{form.errors.expires_at}</span>
                            )}
                        </label>
                        <button
                            disabled={form.processing}
                            className="rounded-lg bg-[#C20E2F] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60 sm:col-span-2"
                        >
                            {form.processing ? 'Mengirim...' : 'Kirim Undangan'}
                        </button>
                    </form>
                    <div className="mt-5 grid gap-3 md:grid-cols-3">
                        {roles.map((role) => (
                            <div key={role.id} className="rounded-xl bg-slate-50 p-3">
                                <p className="text-xs font-bold">{role.name}</p>
                                <p className="mt-1 text-[11px] leading-4 text-slate-500">{role.description}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-5 py-4">
                        <h2 className="text-sm font-bold">
                            Anggota tim{' '}
                            <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                                {team.length}
                            </span>
                        </h2>
                    </div>
                    {team.length === 0 ? (
                        <p className="p-8 text-center text-sm text-slate-500">Belum ada anggota tim untuk event ini.</p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {team.map((member) => {
                                const role = roles.find((item) => item.id === member.role);
                                return (
                                    <article key={member.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                                        <div className="grid size-10 shrink-0 place-items-center rounded-full bg-rose-50 text-sm font-bold text-[#C20E2F]">
                                            {member.name.slice(0, 1).toUpperCase()}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold">{member.name}</p>
                                            <p className="truncate text-xs text-slate-500">{member.email}</p>
                                        </div>
                                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">
                                            {role?.name ?? member.role}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            Aktif sampai{' '}
                                            {member.expires_at
                                                ? new Date(member.expires_at).toLocaleString()
                                                : 'tanpa batas'}
                                        </span>
                                        <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
                                            <label className="text-[10px] font-semibold text-slate-500">
                                                Peran
                                                <select
                                                    value={memberEdits[member.id]?.role ?? member.role}
                                                    onChange={(e) =>
                                                        setMemberEdits((current) => ({
                                                            ...current,
                                                            [member.id]: {
                                                                role: e.target.value,
                                                                expires_at:
                                                                    current[member.id]?.expires_at ??
                                                                    toLocalDateTime(member.expires_at),
                                                            },
                                                        }))
                                                    }
                                                    className="mt-1 block rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                                                >
                                                    {roles.map((item) => (
                                                        <option key={item.id} value={item.id}>
                                                            {item.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label className="text-[10px] font-semibold text-slate-500">
                                                Berlaku sampai
                                                <input
                                                    type="datetime-local"
                                                    value={
                                                        memberEdits[member.id]?.expires_at ??
                                                        toLocalDateTime(member.expires_at)
                                                    }
                                                    onChange={(e) =>
                                                        setMemberEdits((current) => ({
                                                            ...current,
                                                            [member.id]: {
                                                                role: current[member.id]?.role ?? member.role,
                                                                expires_at: e.target.value,
                                                            },
                                                        }))
                                                    }
                                                    className="mt-1 block rounded-md border border-slate-200 px-2 py-1.5 text-xs"
                                                />
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const edit = memberEdits[member.id];
                                                    if (!edit?.expires_at) return;
                                                    router.put(`/events/${event.slug}/access/${member.id}`, {
                                                        role: edit.role,
                                                        expires_at: new Date(edit.expires_at).toISOString(),
                                                    });
                                                }}
                                                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-slate-50"
                                            >
                                                Simpan
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (window.confirm(`Cabut akses ${member.name} dari event ini?`))
                                                    router.delete(`/events/${event.slug}/access/${member.id}`);
                                            }}
                                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                        >
                                            Cabut akses
                                        </button>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
                <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-5 py-4">
                        <h2 className="text-sm font-bold">Undangan tertunda ({pending.length})</h2>
                    </div>
                    {pending.length === 0 ? (
                        <p className="p-6 text-center text-sm text-slate-500">Tidak ada undangan tertunda.</p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {pending.map((invite) => (
                                <article key={invite.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-bold">{invite.email}</p>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {roles.find((role) => role.id === invite.role)?.name ?? invite.role} ·
                                            berlaku sampai {new Date(invite.expires_at).toLocaleString()}
                                        </p>
                                    </div>
                                    <span
                                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${invite.status === 'expired' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'}`}
                                    >
                                        {invite.status === 'expired' ? 'Kedaluwarsa' : 'Menunggu diterima'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (window.confirm(`Cabut undangan untuk ${invite.email}?`))
                                                router.delete(`/events/${event.slug}/access/invitations/${invite.id}`);
                                        }}
                                        className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                    >
                                        Cabut undangan
                                    </button>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}

function toLocalDateTime(value: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
}
