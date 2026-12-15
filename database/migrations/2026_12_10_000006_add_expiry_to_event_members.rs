use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_members", |table| {
            table.timestamp("expires_at").nullable();
        })
        .await
}
