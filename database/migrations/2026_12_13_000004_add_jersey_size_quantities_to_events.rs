use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("events", |table| {
            table.text("jersey_size_quantities").nullable();
        })
        .await
}
