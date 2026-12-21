use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_registrations", |table| {
            table
                .foreign_id("promo_code_id")
                .nullable()
                .references("event_promo_codes")
                .null_on_delete();
            table.index(["payment_status", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("event_registration_niks", |table| {
            table.id();
            table.foreign_id("event_id").references("events").cascade_on_delete();
            table
                .foreign_id("registration_id")
                .references("event_registrations")
                .cascade_on_delete();
            table.string("nik").length(20);
            table.timestamps();
            table.unique(["event_id", "nik"]);
            table.index("registration_id");
        })
        .await?;

    tx.schema()
        .create("event_jersey_allocations", |table| {
            table.id();
            table.foreign_id("event_id").references("events").cascade_on_delete();
            table.string("size").length(10);
            table.integer("allocated_count").unsigned().default(0);
            table.timestamps();
            table.unique(["event_id", "size"]);
        })
        .await?;

    // Backfill primary NIKs from active registrations (ignore duplicates if legacy data exists)
    tx.query(
        r#"
        INSERT INTO event_registration_niks (event_id, registration_id, nik, created_at, updated_at)
        SELECT DISTINCT ON (event_id, regexp_replace(ktp_number, '\D', '', 'g'))
            event_id,
            id,
            regexp_replace(ktp_number, '\D', '', 'g'),
            COALESCE(created_at, NOW()),
            COALESCE(updated_at, NOW())
        FROM event_registrations
        WHERE ktp_number IS NOT NULL
          AND regexp_replace(ktp_number, '\D', '', 'g') <> ''
          AND (status = 'confirmed' OR payment_status IN ('paid', 'free', 'pending'))
        ORDER BY event_id, regexp_replace(ktp_number, '\D', '', 'g'), id ASC
        ON CONFLICT (event_id, nik) DO NOTHING
        "#,
    )
    .statement()
    .await?;

    // Backfill primary jersey size allocations from active registrations
    tx.query(
        r#"
        INSERT INTO event_jersey_allocations (event_id, size, allocated_count, created_at, updated_at)
        SELECT
            event_id,
            TRIM(jersey_size),
            COUNT(*)::integer,
            NOW(),
            NOW()
        FROM event_registrations
        WHERE jersey_size IS NOT NULL
          AND TRIM(jersey_size) <> ''
          AND status IN ('pending', 'confirmed')
        GROUP BY event_id, TRIM(jersey_size)
        ON CONFLICT (event_id, size)
        DO UPDATE SET allocated_count = EXCLUDED.allocated_count, updated_at = NOW()
        "#,
    )
    .statement()
    .await?;

    Ok(())
}
