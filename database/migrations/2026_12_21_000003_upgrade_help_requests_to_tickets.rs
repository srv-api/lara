use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("help_requests", |table| {
            table.string("user_id").length(32).nullable();
            table.string("ticket_code").nullable();
            table.string("access_token").nullable();
            table.string("subject").default("Permintaan Bantuan");
            table.string("status").default("open");
            table.timestamp("last_reply_at").nullable();

            table.foreign(["user_id"]).references("users", ["id"]).null_on_delete();
            table.unique(["ticket_code"]);
            table.index(["user_id", "status"]);
            table.index(["status", "created_at"]);
        })
        .await?;

    tx.query("CREATE SEQUENCE IF NOT EXISTS help_request_replies_id_seq")
        .statement()
        .await?;

    tx.schema()
        .create("help_request_replies", |table| {
            table
                .string("id")
                .length(32)
                .default(db::raw!("generate_custom_id('help_request_replies_id_seq')"))
                .primary();
            table.string("help_request_id").length(32);
            table.string("user_id").length(32).nullable();
            table.string("sender_type").default("user");
            table.string("sender_name");
            table.text("message");
            table.string("image_path").nullable();
            table.timestamps();

            table
                .foreign(["help_request_id"])
                .references("help_requests", ["id"])
                .cascade_on_delete();
            table.foreign(["user_id"]).references("users", ["id"]).null_on_delete();
            table.index(["help_request_id", "created_at"]);
        })
        .await
}
