import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import DashboardNav from '../DashboardNav';
import { formatIDR } from '../../lib/petcah';

type LinkItem = {
    id: string;
    title: string;
    slug: string;
    url: string;
    description: string | null;
    thumbnail: string | null;
    clicks: number;
};
type Product = {
    id: string;
    name: string;
    price: string | number;
    description: string | null;
    image: string | null;
    url: string | null;
    button_text: string;
    is_active: boolean;
};
type PaginationLink = { url: string | null; label: string; active: boolean };
type ProductPage = { data: Product[]; total: number; links: PaginationLink[] };
type CreatorUser = {
    name: string;
    email: string;
    creator?: string | null;
    avatar?: string | null;
    whatsapp?: string | null;
    theme?: string;
    button_shape?: string;
    custom_bg_color?: string | null;
    custom_btn_color?: string | null;
    custom_btn_text_color?: string | null;
};

const creatorThemes: Record<
    string,
    { background: string; foreground: string; muted: string; button: string; buttonText: string }
> = {
    classic: { background: '#fafafa', foreground: '#111827', muted: '#6b7280', button: '#111827', buttonText: '#fff' },
    midnight: { background: '#0d0f12', foreground: '#fff', muted: '#94a3b8', button: '#1a1d24', buttonText: '#fff' },
    slate: { background: '#f1f5f9', foreground: '#0f172a', muted: '#64748b', button: '#334155', buttonText: '#fff' },
};

export default function Index({
    links,
    products,
    user,
}: {
    links: LinkItem[];
    products: ProductPage;
    user: CreatorUser;
}) {
    const form = useForm<{ title: string; slug: string; url: string; description: string; thumbnail: File | null }>({
        title: '',
        slug: '',
        url: '',
        description: '',
        thumbnail: null,
    });
    const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
    const bio = useForm({
        name: user.name,
        email: user.email,
        creator: user.creator ?? '',
        whatsapp: user.whatsapp ?? '',
    });
    const theme = useForm({
        theme: user.theme || 'classic',
        button_shape: user.button_shape || 'rounded',
        custom_bg_color: user.custom_bg_color || '#fafafa',
        custom_btn_color: user.custom_btn_color || '#000000',
        custom_btn_text_color: user.custom_btn_text_color || '#ffffff',
    });
    const productForm = useForm<{
        name: string;
        price: string;
        description: string;
        url: string;
        button_text: string;
        image: File | null;
    }>({ name: '', price: '', description: '', url: '', button_text: 'Beli Sekarang', image: null });
    const [productImagePreview, setProductImagePreview] = useState<string | null>(null);
    const [previewTab, setPreviewTab] = useState<'links' | 'products'>('links');
    const preset = creatorThemes[theme.data.theme] ?? creatorThemes.classic;
    const previewBackground = theme.data.theme === 'custom' ? theme.data.custom_bg_color : preset.background;
    const previewButton = theme.data.theme === 'custom' ? theme.data.custom_btn_color : preset.button;
    const previewButtonText = theme.data.theme === 'custom' ? theme.data.custom_btn_text_color : preset.buttonText;
    const previewRadius =
        theme.data.button_shape === 'pill' ? '999px' : theme.data.button_shape === 'square' ? '4px' : '14px';
    useEffect(() => {
        if (!form.data.thumbnail) {
            setThumbnailPreview(null);
            return;
        }
        const previewUrl = URL.createObjectURL(form.data.thumbnail);
        setThumbnailPreview(previewUrl);
        return () => URL.revokeObjectURL(previewUrl);
    }, [form.data.thumbnail]);
    useEffect(() => {
        if (!productForm.data.image) {
            setProductImagePreview(null);
            return;
        }
        const previewUrl = URL.createObjectURL(productForm.data.image);
        setProductImagePreview(previewUrl);
        return () => URL.revokeObjectURL(previewUrl);
    }, [productForm.data.image]);
    function submit(event: FormEvent) {
        event.preventDefault();
        form.post('/links', { onSuccess: () => form.reset() });
    }
    function submitProduct(event: FormEvent) {
        event.preventDefault();
        productForm.post('/shop', { onSuccess: () => productForm.reset() });
    }
    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <Head title="Link in Bio - petcah." />
            <DashboardNav />
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
                <Link href="/dashboard" className="text-xs font-bold text-[#C20E2F] hover:underline">
                    ← Kembali ke Dashboard
                </Link>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Link in Bio</h1>
                <p className="mt-1 text-sm text-slate-600">
                    Kelola tautan, produk, dan tampilan halaman kreator Anda di satu tempat.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                    <a
                        href="#bio-settings"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700"
                    >
                        Profil &amp; Tema
                    </a>
                    <a
                        href="#bio-links"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700"
                    >
                        Tautan
                    </a>
                    <a
                        href="#bio-products"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700"
                    >
                        Produk
                    </a>
                </div>

                <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0 space-y-6">
                        <section
                            id="bio-settings"
                            className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                        >
                            <div>
                                <h2 className="text-base font-bold text-slate-900">Page Bio</h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Informasi singkat yang tampil di halaman creator Anda.
                                </p>
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    bio.put('/settings/profile');
                                }}
                                className="flex flex-wrap items-end gap-3"
                            >
                                <label className="min-w-[220px] flex-1 text-xs font-semibold text-slate-700">
                                    Creator bio
                                    <input
                                        maxLength={255}
                                        value={bio.data.creator}
                                        onChange={(e) => bio.setData('creator', e.target.value)}
                                        placeholder="Tambahkan bio singkat..."
                                        className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                                <button
                                    disabled={bio.processing}
                                    className="rounded-lg bg-[#ff0020] px-4 py-2.5 text-xs font-bold text-white"
                                >
                                    {bio.processing ? 'Menyimpan...' : 'Save Bio'}
                                </button>
                            </form>
                            <div className="border-t border-slate-100 pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">Theme &amp; Appearance</h3>
                                        <p className="mt-1 text-xs text-slate-500">
                                            Pilih tema preset dan bentuk tombol halaman publik.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={theme.processing}
                                        onClick={() => theme.put('/settings/theme')}
                                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                                    >
                                        Save Theme
                                    </button>
                                </div>
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <label className="text-xs font-semibold text-slate-700">
                                        Theme
                                        <select
                                            value={theme.data.theme}
                                            onChange={(e) => theme.setData('theme', e.target.value)}
                                            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                        >
                                            {[
                                                ['classic', 'Classic Light'],
                                                ['midnight', 'Midnight Dark'],
                                                ['slate', 'Slate'],
                                                ['custom', 'Custom Colors'],
                                            ].map(([v, l]) => (
                                                <option key={v} value={v}>
                                                    {l}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Bentuk Tombol
                                        <select
                                            value={theme.data.button_shape}
                                            onChange={(e) => theme.setData('button_shape', e.target.value)}
                                            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                        >
                                            {['rounded', 'pill', 'square'].map((v) => (
                                                <option key={v}>{v}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                                {theme.data.theme === 'custom' && (
                                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                        {(
                                            [
                                                ['custom_bg_color', 'Background Halaman'],
                                                ['custom_btn_color', 'Background Tombol'],
                                                ['custom_btn_text_color', 'Warna Teks Tombol'],
                                            ] as const
                                        ).map(([key, label]) => (
                                            <label key={key} className="text-[11px] font-semibold text-slate-600">
                                                {label}
                                                <input
                                                    type="color"
                                                    value={theme.data[key]}
                                                    onChange={(e) => theme.setData(key, e.target.value)}
                                                    className="mt-1 block h-9 w-full rounded border border-slate-200 p-1"
                                                />
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>
                        <form
                            id="bio-links"
                            onSubmit={submit}
                            className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                        >
                            <h2 className="text-base font-bold text-slate-900">Create short link</h2>
                            {(
                                [
                                    ['title', 'Judul Tautan', 'text'],
                                    ['slug', 'Slug Kustom (Opsional)', 'text'],
                                    ['url', 'URL Tujuan', 'url'],
                                ] as const
                            ).map(([key, label, type]) => (
                                <label key={key} className="block text-xs font-semibold text-slate-700">
                                    {label}
                                    <input
                                        type={type}
                                        required={key === 'title' || key === 'url'}
                                        maxLength={
                                            key === 'title' ? 100 : key === 'slug' ? 50 : key === 'url' ? 2048 : 255
                                        }
                                        pattern={key === 'slug' ? '[A-Za-z0-9-]*' : undefined}
                                        value={form.data[key]}
                                        onChange={(e) => form.setData(key, e.target.value)}
                                        className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                    />
                                    {form.errors[key] && (
                                        <span className="mt-1 block text-rose-600">{form.errors[key]}</span>
                                    )}
                                </label>
                            ))}
                            <label className="block text-xs font-semibold text-slate-700">
                                Gambar Tombol{' '}
                                <span className="font-normal text-slate-500">
                                    (Opsional · PNG/JPG/WebP · maks. 2 MB)
                                </span>
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(event) => form.setData('thumbnail', event.target.files?.[0] ?? null)}
                                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-bold"
                                />
                                {thumbnailPreview && (
                                    <img
                                        src={thumbnailPreview}
                                        alt="Pratinjau gambar tautan"
                                        className="mt-3 size-16 rounded-xl object-cover"
                                    />
                                )}
                                {form.errors.thumbnail && (
                                    <span className="mt-1 block text-rose-600">{form.errors.thumbnail}</span>
                                )}
                            </label>
                            <label className="block text-xs font-semibold text-slate-700">
                                Deskripsi
                                <textarea
                                    maxLength={255}
                                    rows={2}
                                    value={form.data.description}
                                    onChange={(event) => form.setData('description', event.target.value)}
                                    className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#C20E2F]"
                                />
                            </label>
                            <button
                                disabled={form.processing}
                                className="w-full rounded-xl bg-[#C20E2F] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#a00b26]"
                            >
                                {form.processing ? 'Menyimpan...' : 'Simpan Tautan'}
                            </button>
                        </form>

                        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="text-base font-bold text-slate-900">
                                Your links <span className="text-slate-400">({links.length})</span>
                            </h2>
                            <div className="mt-4 divide-y divide-slate-100">
                                {links.length === 0 ? (
                                    <p className="py-8 text-center text-sm text-slate-500">
                                        Tambahkan tautan pertama Anda.
                                    </p>
                                ) : (
                                    links.map((link) => (
                                        <article
                                            key={link.id}
                                            className="flex flex-wrap items-center justify-between gap-4 py-4"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                {link.thumbnail ? (
                                                    <img
                                                        src={
                                                            link.thumbnail.startsWith('/') ||
                                                            link.thumbnail.startsWith('http')
                                                                ? link.thumbnail
                                                                : `/storage/${link.thumbnail}`
                                                        }
                                                        alt=""
                                                        className="size-10 shrink-0 rounded-lg object-cover"
                                                    />
                                                ) : (
                                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                                                        ↗
                                                    </span>
                                                )}
                                                <div className="min-w-0">
                                                    <h3 className="font-bold text-slate-900">{link.title}</h3>
                                                    <p className="mt-0.5 font-mono text-xs text-[#C20E2F]">
                                                        petcah.com/{link.slug}
                                                    </p>
                                                    <p className="mt-0.5 max-w-md truncate text-xs text-slate-500">
                                                        {link.url}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4 text-xs">
                                                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                                                    {link.clicks} klik
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => router.delete(`/links/${link.id}`)}
                                                    className="font-semibold text-rose-600 hover:underline"
                                                >
                                                    Hapus
                                                </button>
                                            </div>
                                        </article>
                                    ))
                                )}
                            </div>
                        </section>
                        <section
                            id="bio-products"
                            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                        >
                            <div>
                                <h2 className="text-base font-bold text-slate-900">Produk &amp; Shop</h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Produk aktif akan muncul sebagai bagian dari halaman Link in Bio Anda.
                                </p>
                            </div>
                            <form
                                onSubmit={submitProduct}
                                encType="multipart/form-data"
                                className="grid gap-3 sm:grid-cols-2"
                            >
                                <label className="text-xs font-semibold text-slate-700">
                                    Nama Produk
                                    <input
                                        required
                                        maxLength={150}
                                        value={productForm.data.name}
                                        onChange={(e) => productForm.setData('name', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="text-xs font-semibold text-slate-700">
                                    Harga (Rp)
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        max="999999999999"
                                        step="1000"
                                        value={productForm.data.price}
                                        onChange={(e) => productForm.setData('price', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="text-xs font-semibold text-slate-700">
                                    URL Produk / Checkout
                                    <input
                                        type="url"
                                        maxLength={2048}
                                        value={productForm.data.url}
                                        onChange={(e) => productForm.setData('url', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="text-xs font-semibold text-slate-700">
                                    Teks Tombol
                                    <input
                                        maxLength={50}
                                        value={productForm.data.button_text}
                                        onChange={(e) => productForm.setData('button_text', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Deskripsi
                                    <textarea
                                        rows={2}
                                        maxLength={500}
                                        value={productForm.data.description}
                                        onChange={(e) => productForm.setData('description', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                                    Foto Produk{' '}
                                    <span className="font-normal text-slate-500">(JPG, PNG, WebP · maks. 3 MB)</span>
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={(e) => productForm.setData('image', e.target.files?.[0] ?? null)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                                    />
                                    {productImagePreview && (
                                        <img
                                            src={productImagePreview}
                                            alt="Pratinjau produk"
                                            className="mt-3 size-24 rounded-xl object-cover"
                                        />
                                    )}
                                </label>
                                {Object.values(productForm.errors).length > 0 && (
                                    <p className="text-xs font-semibold text-rose-600 sm:col-span-2">
                                        {Object.values(productForm.errors).join(' ')}
                                    </p>
                                )}
                                <button
                                    disabled={productForm.processing}
                                    className="rounded-lg bg-[#C20E2F] px-4 py-2.5 text-xs font-bold text-white sm:col-span-2"
                                >
                                    {productForm.processing ? 'Menyimpan...' : 'Tambah Produk ke Bio'}
                                </button>
                            </form>
                            <div className="divide-y divide-slate-100 border-t border-slate-100">
                                {products.data.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-slate-500">Belum ada produk.</p>
                                ) : (
                                    products.data.map((product) => (
                                        <article key={product.id} className="flex flex-wrap items-center gap-3 py-4">
                                            {product.image ? (
                                                <img
                                                    src={
                                                        product.image.startsWith('/') ||
                                                        product.image.startsWith('http')
                                                            ? product.image
                                                            : `/storage/${product.image}`
                                                    }
                                                    alt=""
                                                    className="size-14 rounded-xl object-cover"
                                                />
                                            ) : (
                                                <span className="grid size-14 place-items-center rounded-xl bg-slate-100">
                                                    🛍
                                                </span>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <h3 className="truncate text-sm font-bold">{product.name}</h3>
                                                <p className="text-xs font-semibold text-[#C20E2F]">
                                                    {formatIDR(product.price)}
                                                </p>
                                                <span
                                                    className={`text-[11px] ${product.is_active ? 'text-emerald-700' : 'text-slate-500'}`}
                                                >
                                                    {product.is_active ? 'Aktif' : 'Nonaktif'}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => router.put(`/shop/${product.id}/toggle`)}
                                                className="text-xs font-semibold text-[#C20E2F]"
                                            >
                                                {product.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => router.delete(`/shop/${product.id}`)}
                                                className="text-xs font-semibold text-rose-600"
                                            >
                                                Hapus
                                            </button>
                                        </article>
                                    ))
                                )}
                                {products.links.length > 3 && (
                                    <nav
                                        aria-label="Halaman produk"
                                        className="flex flex-wrap gap-2 border-t border-slate-100 pt-4"
                                    >
                                        {products.links.map((item, index) =>
                                            item.url ? (
                                                <Link
                                                    key={`${item.label}-${index}`}
                                                    href={item.url}
                                                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${item.active ? 'border-[#C20E2F] bg-[#C20E2F] text-white' : 'border-slate-200 text-slate-600'}`}
                                                >
                                                    {item.label.replace('&laquo;', '‹').replace('&raquo;', '›')}
                                                </Link>
                                            ) : (
                                                <span
                                                    key={`${item.label}-${index}`}
                                                    className="px-2 py-2 text-xs text-slate-400"
                                                >
                                                    {item.label}
                                                </span>
                                            ),
                                        )}
                                    </nav>
                                )}
                            </div>
                        </section>
                    </div>
                    <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
                        <h2 className="text-sm font-bold text-slate-900">Preview Halaman Creator</h2>
                        <div className="mx-auto mt-4 max-w-[250px] rounded-[2.2rem] border-4 border-slate-800 bg-slate-800 p-2 shadow-xl">
                            <div
                                className="min-h-[420px] rounded-[1.7rem] px-3 py-6 text-center"
                                style={{ backgroundColor: previewBackground, color: preset.foreground }}
                            >
                                <div
                                    className="mx-auto grid size-14 place-items-center overflow-hidden rounded-full text-xl font-extrabold"
                                    style={{ backgroundColor: previewButton, color: previewButtonText }}
                                >
                                    {user.avatar ? (
                                        <img
                                            src={
                                                user.avatar.startsWith('/') || user.avatar.startsWith('http')
                                                    ? user.avatar
                                                    : `/storage/${user.avatar}`
                                            }
                                            alt=""
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        user.name.slice(0, 1).toUpperCase()
                                    )}
                                </div>
                                <p className="mt-3 text-sm font-bold">{user.name}</p>
                                <p
                                    className="mt-1 line-clamp-3 text-[10px] leading-relaxed"
                                    style={{ color: preset.muted }}
                                >
                                    {bio.data.creator || 'A place for everything you share.'}
                                </p>
                                <div
                                    className="mt-4 flex rounded-full border p-1 text-[9px] font-bold"
                                    style={{ borderColor: `${previewButton}33` }}
                                >
                                    {(['links', 'products'] as const).map((tab) => (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => setPreviewTab(tab)}
                                            className="flex-1 rounded-full px-2 py-1.5"
                                            style={
                                                previewTab === tab
                                                    ? {
                                                          backgroundColor: previewButton,
                                                          color: previewButtonText,
                                                          borderRadius: previewRadius,
                                                      }
                                                    : { color: preset.muted }
                                            }
                                        >
                                            {tab === 'links' ? '🔗 Links' : '🛍️ Shop'}
                                        </button>
                                    ))}
                                </div>
                                {previewTab === 'links' ? (
                                    <div className="mt-3 flex flex-col gap-2">
                                        {links.slice(0, 5).map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center gap-2 border px-2.5 py-2 text-left text-[10px] font-semibold"
                                                style={{
                                                    borderRadius: previewRadius,
                                                    borderColor: `${previewButton}33`,
                                                    backgroundColor: previewButton,
                                                    color: previewButtonText,
                                                }}
                                            >
                                                {item.thumbnail && (
                                                    <img
                                                        src={
                                                            item.thumbnail.startsWith('/') ||
                                                            item.thumbnail.startsWith('http')
                                                                ? item.thumbnail
                                                                : `/storage/${item.thumbnail}`
                                                        }
                                                        alt=""
                                                        className="size-7 rounded-md object-cover"
                                                    />
                                                )}
                                                <span className="truncate">{item.title}</span>
                                                <span className="ml-auto">↗</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="mt-3 grid grid-cols-2 gap-2">
                                        {products.data
                                            .filter((product) => product.is_active)
                                            .slice(0, 4)
                                            .map((product) => (
                                                <article
                                                    key={product.id}
                                                    className="overflow-hidden border text-left"
                                                    style={{
                                                        borderRadius: previewRadius,
                                                        borderColor: `${previewButton}33`,
                                                    }}
                                                >
                                                    <div className="aspect-square bg-black/5">
                                                        {product.image ? (
                                                            <img
                                                                src={
                                                                    product.image.startsWith('/') ||
                                                                    product.image.startsWith('http')
                                                                        ? product.image
                                                                        : `/storage/${product.image}`
                                                                }
                                                                alt=""
                                                                className="size-full object-cover"
                                                            />
                                                        ) : (
                                                            <div className="grid size-full place-items-center">🛍</div>
                                                        )}
                                                    </div>
                                                    <p className="truncate p-1 text-[9px] font-bold">{product.name}</p>
                                                    <p className="px-1 pb-1 text-[9px]">{formatIDR(product.price)}</p>
                                                </article>
                                            ))}
                                        {productForm.data.name && (
                                            <article
                                                className="overflow-hidden border border-dashed text-left"
                                                style={{
                                                    borderRadius: previewRadius,
                                                    borderColor: `${previewButton}66`,
                                                }}
                                            >
                                                <div className="aspect-square bg-black/5">
                                                    {productImagePreview ? (
                                                        <img
                                                            src={productImagePreview}
                                                            alt=""
                                                            className="size-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="grid size-full place-items-center">🛍</div>
                                                    )}
                                                </div>
                                                <p className="truncate p-1 text-[9px] font-bold">
                                                    {productForm.data.name}
                                                </p>
                                                <p className="px-1 pb-1 text-[9px]">
                                                    {formatIDR(Number(productForm.data.price) || 0)}
                                                </p>
                                            </article>
                                        )}
                                    </div>
                                )}
                                <p className="mt-6 text-[9px]" style={{ color: preset.muted }}>
                                    Made with petcah.
                                </p>
                            </div>
                        </div>
                        <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">
                            Halaman publik:{' '}
                            <span className="font-semibold text-[#C20E2F]">/{user.name.toLowerCase()}</span>
                        </p>
                    </aside>
                </div>
            </main>
        </div>
    );
}
