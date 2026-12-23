use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_registrations", |table| {
            table.index(["user_id", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("event_bookmarks", |table| {
            table.id();
            table.foreign_id("user_id").references("users").cascade_on_delete();
            table.foreign_id("event_id").references("events").cascade_on_delete();
            table.timestamps();
            table.unique(["user_id", "event_id"]);
            table.index(["user_id", "created_at"]);
        })
        .await?;

    Ok(())
}
