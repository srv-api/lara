use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("events", |table| {
            table.boolean("bib_enabled").default(false);
            table.string("bib_prefix").length(16).nullable();
            table.integer("bib_start").default(1);
            table.integer("bib_digits").default(4);
        })
        .await?;

    tx.schema()
        .alter("event_zones", |table| {
            table.string("bib_prefix").length(16).nullable();
        })
        .await?;

    tx.schema()
        .alter("event_registrations", |table| {
            table.text("bib_numbers").nullable();
        })
        .await
}
