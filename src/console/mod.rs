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
    schedule
        .call(release_stale_event_reservations)
        .every_five_minutes()
        .name("release-stale-event-reservations")
        .without_overlapping_for(5.minutes());
}

pub async fn release_stale_event_reservations() -> laravel::Result<()> {
    let _ = crate::services::midtrans::release_stale_pending_registrations().await?;
    Ok(())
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
