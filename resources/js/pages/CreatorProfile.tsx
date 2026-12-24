import { Head } from '@inertiajs/react';
import { useState } from 'react';

type Profile = {
    name: string;
    creator: string | null;
    avatar: string | null;
    theme: string;
    button_shape: string;
    custom_bg_color: string | null;
    custom_btn_color: string | null;
    custom_btn_text_color: string | null;
    instagram: string | null;
    tiktok: string | null;
    website: string | null;
};

type CreatorLink = {
    id: string;
    title: string;
    url: string;
    description: string | null;
    thumbnail: string | null;
};

type CreatorProduct = {
    id: string;
    name: string;
    price: string;
    description: string | null;
    image: string | null;
    url: string | null;
    button_text: string;
};

const themes: Record<string, { background: string; foreground: string; muted: string; button: string; buttonText: string }> = {
    classic: { background: '#fafafa', foreground: '#111827', muted: '#6b7280', button: '#111827', buttonText: '#fff' },
    midnight: { background: '#0d0f12', foreground: '#fff', muted: '#94a3b8', button: '#1a1d24', buttonText: '#fff' },
    slate: { background: '#f1f5f9', foreground: '#0f172a', muted: '#64748b', button: '#334155', buttonText: '#fff' },
    sunset: { background: '#fff7ed', foreground: '#1c1917', muted: '#78716c', button: '#ea580c', buttonText: '#fff' },
    ocean: { background: '#eff6ff', foreground: '#1e3a8a', muted: '#3b82f6', button: '#2563eb', buttonText: '#fff' },
    forest: { background: '#f0fdf4', foreground: '#064e3b', muted: '#059669', button: '#059669', buttonText: '#fff' },
    lavender: { background: '#faf5ff', foreground: '#4c1d95', muted: '#8b5cf6', button: '#7c3aed', buttonText: '#fff' },
};

function publicImage(path: string): string {
    if (/^(https?:)?\/\//i.test(path) || path.startsWith('/')) return path;
    return `/storage/${path}`;
}

export default function CreatorProfile({ profile, links, products }: { profile: Profile; links: CreatorLink[]; products: CreatorProduct[] }) {
    const theme = themes[profile.theme] ?? themes.classic;
    const background = profile.theme === 'custom' ? profile.custom_bg_color ?? theme.background : theme.background;
    const button = profile.theme === 'custom' ? profile.custom_btn_color ?? theme.button : theme.button;
    const buttonText = profile.theme === 'custom' ? profile.custom_btn_text_color ?? theme.buttonText : theme.buttonText;
    const radius = profile.button_shape === 'pill' ? '999px' : profile.button_shape === 'square' ? '4px' : '14px';
    const hasLinks = links.length > 0;
    const hasProducts = products.length > 0;
    const hasTabs = hasLinks && hasProducts;
    const [activeTab, setActiveTab] = useState<'links' | 'shop'>('links');
    const buttonStyle = { borderRadius: radius, backgroundColor: button, color: buttonText };
    const socialLinks = [
        profile.instagram && { label: 'Instagram', href: `https://www.instagram.com/${encodeURIComponent(profile.instagram)}/`, icon: '◎' },
        profile.tiktok && { label: 'TikTok', href: `https://www.tiktok.com/@${encodeURIComponent(profile.tiktok)}`, icon: '♪' },
        profile.website && { label: 'Website', href: profile.website, icon: '↗' },
    ].filter((item): item is { label: string; href: string; icon: string } => Boolean(item));

    return (
        <main className="min-h-screen px-5 py-12" style={{ backgroundColor: background, color: theme.foreground }}>
            <Head title={`${profile.name} - petcah.`} />
            <div className="mx-auto flex w-full max-w-md flex-col items-center">
                <div className="grid size-[84px] place-items-center overflow-hidden rounded-full text-3xl font-bold shadow-sm" style={{ backgroundColor: button, color: buttonText }}>
                    {profile.avatar ? <img src={publicImage(profile.avatar)} alt={profile.name} className="size-full object-cover" /> : profile.name.slice(0, 1).toUpperCase()}
                </div>
                <h1 className="mt-4 text-center text-[22px] font-bold tracking-tight">{profile.name}</h1>
                {profile.creator && <p className="mt-2 max-w-sm text-center text-sm leading-6" style={{ color: theme.foreground, opacity: 0.85 }}>{profile.creator}</p>}
                {socialLinks.length > 0 && (
                    <nav aria-label="Media sosial kreator" className="mt-4 flex flex-wrap justify-center gap-2">
                        {socialLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition hover:-translate-y-0.5"
                                style={{ ...buttonStyle, borderColor: `${button}22` }}
                            >
                                <span aria-hidden="true">{link.icon}</span>{link.label}
                            </a>
                        ))}
                    </nav>
                )}
                {hasTabs && (
                    <div role="tablist" aria-label="Konten kreator" className="mt-8 flex w-full gap-2 rounded-full border p-1" style={{ borderColor: `${button}22` }}>
                        {(['links', 'shop'] as const).map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === tab}
                                onClick={() => setActiveTab(tab)}
                                className="flex-1 rounded-full px-4 py-2 text-sm font-semibold transition"
                                style={activeTab === tab ? buttonStyle : { color: theme.muted }}
                            >
                                {tab === 'links' ? '🔗 Links' : '🛍️ Shop'}
                            </button>
                        ))}
                    </div>
                )}

                {hasLinks && (
                    <section aria-label="Tautan kreator" role={hasTabs ? 'tabpanel' : undefined} className={`${hasTabs ? 'mt-4' : 'mt-8'} flex w-full flex-col gap-3 ${hasTabs && activeTab !== 'links' ? 'hidden' : ''}`}>
                        {links.map((link) => (
                            <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="flex min-h-14 items-center gap-3 border px-4 py-3 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:shadow-md" style={{ ...buttonStyle, borderColor: `${button}22` }}>
                                {link.thumbnail && <img src={publicImage(link.thumbnail)} alt="" className="size-9 shrink-0 rounded-lg object-cover" />}
                                <span className="min-w-0 flex-1">{link.title}{link.description && <span className="mt-1 block text-xs font-normal opacity-75">{link.description}</span>}</span>
                                <span aria-hidden="true">↗</span>
                            </a>
                        ))}
                    </section>
                )}

                {hasProducts && (
                    <section aria-label="Produk kreator" role={hasTabs ? 'tabpanel' : undefined} className={`${hasTabs ? 'mt-4' : hasLinks ? 'mt-10' : 'mt-8'} w-full ${hasTabs && activeTab !== 'shop' ? 'hidden' : ''}`}>
                        {!hasTabs && <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wider">Shop</h2>}
                        <div className="grid grid-cols-2 gap-3">
                            {products.map((product) => (
                                <article key={product.id} className="overflow-hidden border shadow-sm" style={{ borderRadius: radius, borderColor: `${button}22` }}>
                                    <div className="aspect-square bg-black/5">
                                        {product.image ? <img src={publicImage(product.image)} alt={product.name} className="size-full object-cover" /> : <div className="grid size-full place-items-center text-3xl" style={{ color: theme.muted }}>🛍</div>}
                                    </div>
                                    <div className="p-3">
                                        <h3 className="line-clamp-2 text-sm font-semibold">{product.name}</h3>
                                        <p className="mt-1 text-sm font-bold">Rp {Number(product.price).toLocaleString('id-ID')}</p>
                                        {product.description && <p className="mt-2 line-clamp-3 text-xs leading-5 opacity-75">{product.description}</p>}
                                        {product.url && <a href={product.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex w-full justify-center px-3 py-2 text-xs font-semibold" style={buttonStyle}>{product.button_text || 'Beli Sekarang'}</a>}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>
                )}

                {!hasLinks && !hasProducts && <p className="mt-8 w-full border border-dashed p-5 text-center text-sm" style={{ borderColor: `${theme.foreground}30`, color: theme.muted }}>Belum ada tautan atau produk publik.</p>}

                <footer className="mt-auto pt-12 text-xs" style={{ color: theme.muted }}>Made with <span className="font-semibold">petcah.</span></footer>
            </div>
        </main>
    );
}
