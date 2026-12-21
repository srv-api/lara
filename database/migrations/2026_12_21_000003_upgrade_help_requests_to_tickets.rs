use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("help_requests", |table| {
            table.foreign_id("user_id").nullable().constrained().null_on_delete();
            table.string("ticket_code").nullable();
            table.string("access_token").nullable();
            table.string("subject").default("Permintaan Bantuan");
            table.string("status").default("open");
            table.timestamp("last_reply_at").nullable();

            table.unique(["ticket_code"]);
            table.index(["user_id", "status"]);
            table.index(["status", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("help_request_replies", |table| {
            table.id();
            table.foreign_id("help_request_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").nullable().constrained().null_on_delete();
            table.string("sender_type").default("user");
            table.string("sender_name");
            table.text("message");
            table.string("image_path").nullable();
            table.timestamps();

            table.index(["help_request_id", "created_at"]);
        })
        .await
}
