use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema().drop_if_exists("ratings").await?;
    tx.schema().drop_if_exists("api_logs").await?;
    tx.schema().drop_if_exists("webhook_configs").await?;
    tx.schema().drop_if_exists("allowed_domains").await?;
    tx.schema().drop_if_exists("applications").await?;

    Ok(())
}
