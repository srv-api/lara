use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_registrations", |table| {
            table.string("jersey_size").length(5).nullable();
        })
        .await
}
