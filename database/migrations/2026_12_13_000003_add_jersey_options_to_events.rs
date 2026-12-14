use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("events", |table| {
            table.text("jersey_sizes").nullable();
            table.boolean("jersey_size_selection_enabled").default(false);
        })
        .await
}
