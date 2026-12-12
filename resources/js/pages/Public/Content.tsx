import { Head, Link } from '@inertiajs/react';

type Section = { title: string; body: string[] };
const copy: Record<string, { title: string; intro: string; updated?: string; sections: Section[] }> = {
    policy: {
        title: 'Kebijakan Privasi', intro: 'Komitmen petcah dalam menjaga data pribadi, privasi profil, dan transaksi Anda.', updated: '21 November 2026', sections: [
            { title: 'Pendahuluan', body: ['Kebijakan ini menjelaskan bagaimana petcah mengumpulkan, menggunakan, menyimpan, dan melindungi informasi saat Anda memakai layanan sebagai kreator, pendiri, atau pendukung.'] },
            { title: 'Data yang dikumpulkan', body: ['Informasi akun seperti nama, email, username, dan autentikasi; profil publik seperti tautan, produk, gambar, dan tema; data dukungan, langganan, dan rekening payout; serta data teknis seperti alamat IP, browser, dan interaksi layanan.'] },
            { title: 'Penggunaan informasi', body: ['Kami memakai informasi untuk mengoperasikan fitur profil, langganan, dukungan dan event; memproses pembayaran; menyediakan analitik; serta mencegah spam, penipuan, dan penyalahgunaan.'] },
            { title: 'Konten publik', body: ['Informasi yang Anda tampilkan pada profil dan event publik dapat diakses di internet melalui tautan langsung. Anda bertanggung jawab atas keabsahan konten yang dipublikasikan.'] },
            { title: 'Keamanan dan pihak ketiga', body: ['Kami menggunakan koneksi terenkripsi dan penyimpanan kata sandi yang di-hash. Data hanya dibagikan kepada penyedia pembayaran untuk memproses transaksi atau saat diwajibkan oleh hukum.'] },
            { title: 'Hak pengguna', body: ['Anda dapat memperbarui profil, menghapus tautan atau produk melalui dashboard, dan meminta penutupan akun melalui tim dukungan petcah.'] },
        ]
    },
    terms: {
        title: 'Syarat & Ketentuan', intro: 'Ketentuan penggunaan dan kesepakatan layanan antara pengguna dan petcah.', updated: '21 November 2026', sections: [
            { title: 'Penerimaan ketentuan', body: ['Dengan membuat akun atau memakai petcah, Anda menyatakan telah membaca dan menyetujui syarat ini. Jangan gunakan layanan jika Anda tidak menyetujuinya.'] },
            { title: 'Akun dan tanggung jawab', body: ['Pengguna harus berusia sekurangnya 13 tahun, memberi informasi yang akurat, menjaga kata sandi, dan bertanggung jawab atas aktivitas akunnya. Username tidak boleh melanggar hak cipta, merek, atau meniru pihak lain.'] },
            { title: 'Konten dan transaksi', body: ['Pengguna bertanggung jawab atas konten, produk, event, dan informasi pembayaran yang dipublikasikan. Pembayaran dan dukungan diproses oleh penyedia pembayaran pihak ketiga sesuai ketentuan mereka.'] },
            { title: 'Penggunaan yang dilarang', body: ['Dilarang menggunakan layanan untuk aktivitas ilegal, penipuan, phishing, spam, pelanggaran hak pihak lain, atau tindakan yang mengganggu keamanan platform.'] },
            { title: 'Perubahan layanan', body: ['petcah dapat memperbarui fitur dan ketentuan. Perubahan material akan diumumkan melalui layanan. Penggunaan berkelanjutan setelah perubahan berlaku berarti Anda menerima ketentuan terbaru.'] },
        ]
    },
    refund: {
        title: 'Kebijakan Pengembalian Dana', intro: 'Ketentuan pembatalan langganan, dukungan kreator, dan pengajuan refund di petcah.', updated: '21 November 2026', sections: [
            { title: 'Langganan Business', body: ['Untuk pelanggan pertama, refund dapat diajukan dalam 7 hari kalender setelah transaksi jika terdapat kendala teknis atau fitur tidak sesuai. Setelah periode tersebut, pembayaran tidak dapat dikembalikan. Pembatalan menghentikan perpanjangan otomatis dan akses tetap aktif hingga periode berakhir.'] },
            { title: 'Dukungan kreator', body: ['Dukungan atau tip bersifat apresiasi sukarela dan tidak dapat dikembalikan setelah berhasil diproses. Pengecualian berlaku untuk transaksi ganda atau tidak sah yang dapat diverifikasi.'] },
            { title: 'Transaksi ganda', body: ['Hubungi tim dukungan dalam 14 hari kerja dengan bukti pembayaran dan ID transaksi. Kelebihan pembayaran dikembalikan setelah verifikasi.'] },
            { title: 'Mengajukan refund', body: ['Kirim permohonan berisi email akun, ID transaksi, dan alasan ke support@petcah. Tim akan meninjau dalam 1–3 hari kerja. Refund yang disetujui kembali ke metode pembayaran awal dalam 3–7 hari kerja.'] },
        ]
    },
    blog: {
        title: 'Blog petcah', intro: 'Cerita, panduan, dan kabar terbaru untuk kreator dan komunitas.', sections: [
            { title: 'Mulai membangun halaman kreator', body: ['Satukan identitas, tautan, produk, dan cara audiens mendukung karya Anda. Buat profil, pilih tema, lalu bagikan satu alamat di seluruh kanal.'] },
            { title: 'Menyiapkan alert untuk live stream', body: ['Gunakan browser source overlay sebagai sumber di OBS atau software streaming lain. Uji tampilan sebelum siaran dan pastikan URL overlay tidak dibagikan ke publik.'] },
            { title: 'Mengadakan event komunitas', body: ['Buat halaman acara dengan jadwal, lokasi, kapasitas, serta kategori tiket. Bagikan halaman event agar peserta dapat mendaftar.'] },
        ]
    },
    overlays: {
        title: 'OBS Stream Overlay', intro: 'Tampilkan dukungan audiens secara langsung saat Anda live.', sections: [
            { title: 'Cara kerja', body: ['Overlay petcah berjalan sebagai browser source dan menampilkan alert tip pada siaran. Tautan overlay dan QR dukungan dibuat dari dashboard kreator.'] },
            { title: 'Cara memasang', body: ['Masuk ke dashboard, buka OBS Overlay, salin URL browser source, lalu tambahkan sebagai Browser Source di OBS Studio atau Streamlabs. Atur lebar dan tinggi sesuai tata letak siaran, kemudian kirim alert uji.'] },
            { title: 'Platform', body: ['Kompatibel dengan OBS Studio, Streamlabs, Twitch, YouTube Live, dan TikTok Live selama platform mendukung browser source.'] },
        ]
    },
    docs: {
        title: 'Dokumentasi API', intro: 'Gunakan bearer token Sanctum untuk mengakses API petcah.', sections: [
            { title: 'Autentikasi', body: ['POST /api/auth/register membuat akun. POST /api/auth/login menghasilkan token. Sertakan header Authorization: Bearer {id}|{token} pada endpoint yang memerlukan autentikasi.'] },
            { title: 'Tautan', body: ['GET /api/v1/links mengambil tautan akun. POST /api/v1/links membuat tautan dengan title, slug, url, dan description. DELETE /api/v1/links/{id} menghapus tautan milik akun.'] },
            { title: 'Profil autentikasi', body: ['GET /api/auth/me menampilkan akun token saat ini. POST /api/auth/logout mencabut token yang digunakan. Semua respons memakai JSON.'] },
        ]
    },
};

export default function Content({ page }: { page: string }) {
    const data = copy[page] ?? copy.blog;
    return <main className="min-h-screen bg-[#0B0C0E] px-6 py-8 text-[#EAE8E1] sm:px-10"><Head title={`${data.title} - petcah.`} /><div className="mx-auto max-w-4xl"><header className="flex items-center justify-between border-b border-white/10 pb-5"><Link href="/" className="font-mono text-sm font-semibold tracking-[0.16em] text-[#85D7D0]">petcah.</Link><nav className="flex gap-4 font-mono text-[10px] text-[#9498A0]"><Link href="/events">Event</Link><Link href="/community">Komunitas</Link><Link href="/login">Masuk</Link></nav></header><p className="mt-10 font-mono text-[10px] uppercase tracking-[0.2em] text-[#85D7D0]">Petcah · Informasi</p><h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{data.title}</h1><p className="mt-4 max-w-2xl text-base leading-7 text-[#9498A0]">{data.intro}</p>{data.updated && <p className="mt-4 font-mono text-[10px] text-[#626770]">Terakhir diperbarui: {data.updated}</p>}<div className="mt-10 divide-y divide-white/10 border-y border-white/10">{data.sections.map((section, index) => <section key={section.title} className="py-7"><h2 className="text-lg font-semibold"><span className="mr-3 font-mono text-xs text-[#85D7D0]">{String(index + 1).padStart(2, '0')}</span>{section.title}</h2>{section.body.map((paragraph) => <p key={paragraph} className="mt-3 max-w-3xl text-sm leading-7 text-[#C8C8C4]">{paragraph}</p>)}</section>)}</div><footer className="mt-10 flex flex-wrap gap-4 border-t border-white/10 pt-6 font-mono text-[10px] text-[#626770]"><Link href="/policy">Privasi</Link><Link href="/terms">Syarat</Link><Link href="/refund">Refund</Link><Link href="/blog">Blog</Link></footer></div></main>;
}
