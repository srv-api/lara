use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("event_registrations", |table| {
            table.index(["user_id", "created_at"]);
        })
        .await?;

    tx.query("CREATE SEQUENCE IF NOT EXISTS event_bookmarks_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("event_bookmarks", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('event_bookmarks_id_seq')"))
                .primary();
            table.string("user_id").length(32);
            table.string("event_id").length(32);
            table.timestamps();
            table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
            table.foreign(["event_id"]).references("events", ["id"]).cascade_on_delete();
            table.unique(["user_id", "event_id"]);
            table.index(["user_id", "created_at"]);
        })
        .await?;

    Ok(())
}
