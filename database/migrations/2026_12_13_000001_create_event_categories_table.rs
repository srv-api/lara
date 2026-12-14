use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("event_categories", |table| {
            table.id();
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
