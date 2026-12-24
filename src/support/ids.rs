use laravel::db;

/// Generates a 7-character random alphanumeric prefix followed by the table's
/// auto-incrementing sequence number (e.g. `a123asa1`).
pub async fn next_id(table: &str) -> laravel::Result<String> {
    let seq = format!("{table}_id_seq");
    db::query!("SELECT generate_custom_id({seq})")
        .scalar::<String>()
        .await?
        .ok_or_else(|| laravel::abort(500))
}
