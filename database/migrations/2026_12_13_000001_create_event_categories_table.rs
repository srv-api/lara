use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE IF NOT EXISTS event_categories_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("event_categories", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('event_categories_id_seq')"))
                .primary();
            table.string("name").length(100).unique();
        })
        .await?;

    for name in [
        "Agama & Spiritualitas",
        "Aktivitas Sekolah & Kampus",
        "Bisnis & Keuangan",
        "Fashion & Kecantikan",
        "Hobi & Gaya Hidup",
        "Keluarga & Anak",
        "Kesehatan & Kebugaran",
        "Komedi & Pertunjukan",
        "Lingkungan & Keberlanjutan",
        "Makanan & Minuman",
        "Media & Hiburan",
        "Musik",
        "Olahraga & Kebugaran",
        "Otomotif",
        "Pendidikan",
        "Pengembangan Diri",
        "Perjalanan & Alam Terbuka",
        "Sains & Teknologi",
        "Seni & Budaya",
        "Sosial & Politik",
    ] {
        laravel::db::query!(tx, "INSERT INTO event_categories (name) VALUES ({name})")
            .insert()
            .await?;
    }

    Ok(())
}
