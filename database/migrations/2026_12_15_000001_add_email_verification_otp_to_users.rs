use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.string("email_verification_code_hash").length(64).nullable();
            table.timestamp("email_verification_code_expires_at").nullable();
            table.integer("email_verification_code_attempts").unsigned().default(0);
        })
        .await
}
