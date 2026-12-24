use laravel::db::seeder;
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::time::{Dates, ToSpan};

use crate::models::{Event, EventZone, User};

struct DemoZone {
    name: &'static str,
    price: &'static str,
    capacity: i32,
    description: &'static str,
}

struct DemoEvent {
    title: &'static str,
    slug: &'static str,
    tagline: &'static str,
    description: &'static str,
    category: &'static str,
    venue_name: &'static str,
    city: &'static str,
    address: &'static str,
    banner_url: &'static str,
    days_ago: i64,
    capacity: i32,
    tags: &'static str,
    zones: &'static [DemoZone],
}

const DEMO_EVENTS: &[DemoEvent] = &[
    DemoEvent {
        title: "Jakarta City Night Run 10K",
        slug: "jakarta-city-night-run-10k",
        tagline: "Lari malam menyusuri pusat kota Jakarta.",
        description: "Ajang lari 5K dan 10K dengan rute dari Gelora Bung Karno, melewati kawasan Senayan, dan kembali ke area festival. Peserta mendapat nomor BIB, medali finisher, water station, dan akses ke area pemulihan setelah lomba.",
        category: "Olahraga & Kebugaran",
        venue_name: "Plaza Tenggara Gelora Bung Karno",
        city: "Jakarta",
        address: "Jl. Pintu Satu Senayan, Jakarta Pusat",
        banner_url: "https://images.unsplash.com/photo-1744868646551-250d3ecfc286?auto=format&fit=crop&w=1600&q=80",
        days_ago: 14,
        capacity: 2500,
        tags: "lari,10K,5K,night run,Jakarta",
        zones: &[
            DemoZone {
                name: "5K Fun Run",
                price: "125000",
                capacity: 1200,
                description: "Termasuk BIB dan medali finisher.",
            },
            DemoZone {
                name: "10K Race",
                price: "185000",
                capacity: 1000,
                description: "Termasuk BIB, medali, dan timing chip.",
            },
            DemoZone {
                name: "10K Race Pack",
                price: "275000",
                capacity: 300,
                description: "Paket race dengan jersey resmi event.",
            },
        ],
    },
    DemoEvent {
        title: "Pasar Rasa Nusantara",
        slug: "pasar-rasa-nusantara",
        tagline: "Jelajah kuliner daerah dalam satu akhir pekan.",
        description: "Festival kuliner keluarga yang menghadirkan tenant makanan dari berbagai daerah, demo memasak, kelas singkat kopi, dan pertunjukan musik akustik. Tiket masuk dapat ditukar dengan voucher makanan di area festival.",
        category: "Makanan & Minuman",
        venue_name: "Taman Ismail Marzuki",
        city: "Jakarta",
        address: "Jl. Cikini Raya No. 73, Jakarta Pusat",
        banner_url: "https://images.unsplash.com/photo-1754279492960-ac2b32098148?auto=format&fit=crop&w=1600&q=80",
        days_ago: 28,
        capacity: 1800,
        tags: "kuliner,family,festival,makanan",
        zones: &[
            DemoZone {
                name: "Tiket Harian",
                price: "50000",
                capacity: 1400,
                description: "Termasuk voucher kuliner senilai Rp25.000.",
            },
            DemoZone {
                name: "Paket Keluarga",
                price: "175000",
                capacity: 400,
                description: "Tiket untuk empat orang dan voucher kuliner.",
            },
        ],
    },
    DemoEvent {
        title: "Bandung Creative Tech Forum",
        slug: "bandung-creative-tech-forum",
        tagline: "Temu kreator, startup, dan pelaku teknologi.",
        description: "Konferensi sehari berisi diskusi produk digital, lokakarya desain, sesi karier teknologi, dan networking. Peserta dapat memilih kelas praktik setelah sesi utama dan memperoleh materi acara melalui email.",
        category: "Sains & Teknologi",
        venue_name: "Bandung Creative Hub",
        city: "Bandung",
        address: "Jl. Laswi No. 7, Bandung",
        banner_url: "https://images.unsplash.com/photo-1582192904915-d89c7250b235?auto=format&fit=crop&w=1600&q=80",
        days_ago: 42,
        capacity: 650,
        tags: "teknologi,startup,kreatif,workshop",
        zones: &[
            DemoZone {
                name: "Regular Pass",
                price: "150000",
                capacity: 450,
                description: "Akses seluruh sesi dan area networking.",
            },
            DemoZone {
                name: "Workshop Pass",
                price: "275000",
                capacity: 200,
                description: "Akses konferensi dan satu lokakarya pilihan.",
            },
        ],
    },
    DemoEvent {
        title: "Jazz Senja Kota Tua",
        slug: "jazz-senja-kota-tua",
        tagline: "Musik jazz, suasana terbuka, dan sore di Kota Tua.",
        description: "Pertunjukan musik sore hingga malam dengan penampil jazz lokal, area duduk terbatas, tenant makanan, dan tur singkat kawasan Kota Tua sebelum acara. Acara berlangsung di area terbuka.",
        category: "Musik",
        venue_name: "Taman Fatahillah",
        city: "Jakarta",
        address: "Kawasan Kota Tua, Jakarta Barat",
        banner_url: "https://images.unsplash.com/photo-1625205336323-0032f33076fb?auto=format&fit=crop&w=1600&q=80",
        days_ago: 56,
        capacity: 1200,
        tags: "jazz,musik,konser,Kota Tua",
        zones: &[
            DemoZone {
                name: "Festival Standing",
                price: "100000",
                capacity: 900,
                description: "Akses area festival berdiri.",
            },
            DemoZone {
                name: "Lounge Seat",
                price: "225000",
                capacity: 300,
                description: "Tempat duduk bernomor di area lounge.",
            },
        ],
    },
    DemoEvent {
        title: "Yogyakarta Heritage Walk",
        slug: "yogyakarta-heritage-walk",
        tagline: "Jalan santai mengenal cerita dan sudut bersejarah Yogyakarta.",
        description: "Tur jalan kaki santai bersama pemandu lokal dari kawasan Malioboro menuju titik-titik bersejarah di pusat kota. Termasuk air minum, peta rute, dan kudapan tradisional di akhir perjalanan.",
        category: "Perjalanan & Alam Terbuka",
        venue_name: "Titik Nol Kilometer Yogyakarta",
        city: "Yogyakarta",
        address: "Jl. Pangurakan, Ngupasan, Gondomanan, Yogyakarta",
        banner_url: "https://images.unsplash.com/photo-1706865369220-246f8b3a93dd?auto=format&fit=crop&w=1600&q=80",
        days_ago: 70,
        capacity: 180,
        tags: "heritage,walking tour,budaya,Yogyakarta",
        zones: &[
            DemoZone {
                name: "Tiket Umum",
                price: "85000",
                capacity: 140,
                description: "Tur berpemandu, air minum, dan kudapan.",
            },
            DemoZone {
                name: "Paket Rombongan",
                price: "300000",
                capacity: 40,
                description: "Paket untuk empat peserta dalam satu pemesanan.",
            },
        ],
    },
    DemoEvent {
        title: "Bali Beach Cleanup & Community Run",
        slug: "bali-beach-cleanup-community-run",
        tagline: "Mulai pagi dengan lari santai dan aksi bersih pantai.",
        description: "Kegiatan komunitas yang menggabungkan lari santai 3K, bersih-bersih pantai, dan diskusi pengelolaan sampah. Sarung tangan dan kantong pilah sampah disediakan panitia. Peserta dianjurkan membawa botol minum sendiri.",
        category: "Lingkungan & Keberlanjutan",
        venue_name: "Pantai Mertasari",
        city: "Denpasar",
        address: "Sanur, Denpasar Selatan, Bali",
        banner_url: "https://images.unsplash.com/photo-1617953141905-b27fb1f17d88?auto=format&fit=crop&w=1600&q=80",
        days_ago: 84,
        capacity: 350,
        tags: "lingkungan,cleanup,community run,Bali",
        zones: &[
            DemoZone {
                name: "Peserta Umum",
                price: "0",
                capacity: 300,
                description: "Gratis, termasuk perlengkapan kegiatan.",
            },
            DemoZone {
                name: "Paket Komunitas",
                price: "50000",
                capacity: 50,
                description: "Paket perlengkapan kegiatan untuk peserta komunitas.",
            },
        ],
    },
];

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    let user = match User::query().filter(User::email.eq("test@example.com")).first().await? {
        Some(user) => user,
        None => {
            create!(User::factory() {
                name: "Test User",
                email: "test@example.com",
            })
            .await?
        }
    };

    for demo in DEMO_EVENTS {
        let starts_at = laravel::now().minus(demo.days_ago.days());
        let ends_at = starts_at.clone().plus(5.hours());
        let sales_ends_at = starts_at.clone().minus(1.days());
        if let Some(mut existing) = Event::query().filter(Event::slug.eq(demo.slug)).first().await? {
            update!(existing {
                banner_url: Some(demo.banner_url.to_owned()),
                starts_at,
                ends_at: Some(ends_at),
                sales_ends_at: Some(sales_ends_at),
            })
            .await?;
            continue;
        }

        let first_price: Decimal = demo.zones[0].price.parse().unwrap();
        let public_code = loop {
            let value =
                u32::from_str_radix(&laravel::str::uuid().to_string().replace('-', "")[..8], 16).unwrap_or_default();
            let code = format!("{:05}", 10_000 + value % 90_000);
            if Event::query()
                .filter(Event::public_code.eq(code.clone()))
                .first()
                .await?
                .is_none()
            {
                break code;
            }
        };

        let event = create!(Event {
            id: crate::support::ids::next_id("events").await?,
            user_id: user.id.clone(),
            public_code,
            title: demo.title,
            slug: demo.slug,
            tagline: demo.tagline,
            description: demo.description,
            category: demo.category,
            event_type: "offline",
            starts_at,
            ends_at,
            sales_ends_at: Some(sales_ends_at),
            timezone: "Asia/Jakarta",
            location: demo.address,
            banner_url: demo.banner_url,
            organizer_name: "Petcah Demo Community",
            organizer_contact: "demo@petcah.local",
            capacity: demo.capacity,
            is_free: demo.zones[0].price == "0",
            ticket_price: first_price,
            status: "published",
            age_restriction: "all",
            seating_mode: "zoned",
            venue_name: demo.venue_name,
            city: demo.city,
            max_tickets_per_order: 5,
            is_refundable: true,
            visibility: "public",
            dress_code: "Pakaian nyaman sesuai kegiatan",
            terms_conditions: "Tiket berlaku untuk satu peserta. Jadwal dapat berubah mengikuti kondisi lokasi dan cuaca.",
            tags: demo.tags,
        })
        .await?;

        for (sort_order, zone) in demo.zones.iter().enumerate() {
            create!(EventZone {
                id: crate::support::ids::next_id("event_zones").await?,
                event_id: event.id.clone(),
                name: zone.name,
                seating_type: "free",
                price: zone.price.parse::<Decimal>().unwrap(),
                capacity: zone.capacity,
                description: zone.description,
                badge_color: "#C20E2F",
                sort_order: sort_order as i32,
            })
            .await?;
        }
    }

    Ok(())
}
