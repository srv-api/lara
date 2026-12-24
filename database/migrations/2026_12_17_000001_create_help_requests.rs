use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("CREATE SEQUENCE IF NOT EXISTS help_requests_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("help_requests", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('help_requests_id_seq')"))
                .primary();
            table.string("name");
            table.string("email");
            table.text("message");
            table.timestamps();
            table.index(["created_at"]);
        })
        .await
}
