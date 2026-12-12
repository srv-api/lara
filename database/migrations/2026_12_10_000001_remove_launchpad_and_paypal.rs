use laravel::db::{AnyTransaction, Driver};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema().drop_if_exists("startup_upvotes").await?;
    tx.schema().drop_if_exists("startups").await?;

    tx.query("DELETE FROM payment_accounts WHERE type = 'paypal'")
        .statement()
        .await?;

    if matches!(tx.driver(), Driver::Postgres) {
        tx.query("ALTER TABLE payment_accounts DROP CONSTRAINT IF EXISTS payment_accounts_type_check")
            .statement()
            .await?;
        tx.query("ALTER TABLE payment_accounts ADD CONSTRAINT payment_accounts_type_check CHECK (type IN ('bank'))")
            .statement()
            .await?;
    }

    tx.schema()
        .alter("subscriptions", |table| {
            table.drop_column(["paypal_order_id", "paypal_capture_id"]);
            table.string("payment_gateway").length(20).default("midtrans").change();
        })
        .await?;

    Ok(())
}
