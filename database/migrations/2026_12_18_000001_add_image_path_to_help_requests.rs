use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("help_requests", |table| {
            table.string("image_path").nullable();
        })
        .await
}
