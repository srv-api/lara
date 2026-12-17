use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.string("instagram").nullable();
            table.string("tiktok").nullable();
            table.string("website").nullable();
        })
        .await
}
