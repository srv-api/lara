use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("help_requests", |table| {
            table.id();
            table.string("name");
            table.string("email");
            table.text("message");
            table.timestamps();
            table.index(["created_at"]);
        })
        .await
}
