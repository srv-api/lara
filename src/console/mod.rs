mod inspire;

use laravel::schedule::{self, Schedule};
use laravel::time::ToSpan;

use crate::models::User;

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("inspire").hourly();
    schedule.call(delete_accounts_past_grace_period).hourly();
    schedule
        .call(crate::actions::database_backups::create)
        .hourly()
        .name("database-backup")
        .without_overlapping_for(10.minutes());
}

pub async fn delete_accounts_past_grace_period() -> laravel::Result<()> {
    let users = User::query()
        .filter(User::account_deletion_at.is_not_null() & User::account_deletion_at.lt(laravel::now()))
        .get()
        .await?;

    for user in users {
        user.delete().await?;
    }

    Ok(())
}
