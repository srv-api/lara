use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use laravel::config::Section;
use laravel::config::database::{Database, Host, Source};
use laravel::process::Process;

use crate::config::database_backup::DatabaseBackupSettings;

const RETAIN_BACKUPS: usize = 24;

pub async fn create(database: Section<Database>, settings: Section<DatabaseBackupSettings>) -> laravel::Result<()> {
    let connection = database
        .connections
        .get(&database.default)
        .ok_or_else(|| backup_error("Default database connection is not configured"))?;
    let database_url = connection
        .write
        .as_ref()
        .and_then(|endpoint| {
            endpoint.hosts.iter().find_map(|host| match host {
                Host::Url(url) => Some(url.as_str()),
                Host::Address(_) => None,
            })
        })
        .or_else(|| match &connection.source {
            Source::Url(url) => Some(url.as_str()),
            _ => None,
        })
        .ok_or_else(|| backup_error("Database backup requires a PostgreSQL URL"))?;

    if !database_url.starts_with("postgres://") && !database_url.starts_with("postgresql://") {
        return Err(backup_error("Database backup requires PostgreSQL"));
    }

    let backup_dir = PathBuf::from("storage/app/backups");
    fs::create_dir_all(&backup_dir).map_err(backup_error)?;
    restrict_directory(&backup_dir)?;

    let timestamp: String = laravel::now()
        .to_string()
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .collect();
    let filename = format!("petcah-{timestamp}-{}.dump", std::process::id());
    let backup_path = backup_dir.join(filename);
    let temporary_path = backup_path.with_extension("dump.tmp");
    let temporary_path_arg = temporary_path.to_string_lossy().into_owned();
    let pg_dump = resolve_pg_dump(&settings.pg_dump_path);
    let pg_dump_arg = pg_dump.to_string_lossy().into_owned();
    let mut pg_database = url::Url::parse(database_url).map_err(backup_error)?;
    let password = pg_database.password().map(|password| {
        percent_encoding::percent_decode_str(password)
            .decode_utf8_lossy()
            .into_owned()
    });
    if password.is_some() {
        pg_database
            .set_password(None)
            .map_err(|_| backup_error("Could not safely parse the database URL"))?;
    }

    let mut process = Process::new([
        &pg_dump_arg,
        "--format=custom",
        "--no-password",
        "--file",
        &temporary_path_arg,
        "--dbname",
        pg_database.as_str(),
    ]);
    if let Some(password) = password {
        process = process.env("PGPASSWORD", password);
    }
    let result = process.run().await.map_err(backup_error)?;

    if result.failed() {
        let _ = fs::remove_file(&temporary_path);
        let details = result.error_output();
        let details = details.trim().replace(database_url, "[redacted database URL]");
        return Err(backup_error(format!(
            "pg_dump failed with exit code {:?}: {}",
            result.exit_code(),
            if details.is_empty() {
                "no error details"
            } else {
                &details
            }
        )));
    }

    let metadata = fs::metadata(&temporary_path).map_err(backup_error)?;
    if metadata.len() == 0 {
        let _ = fs::remove_file(&temporary_path);
        return Err(backup_error("pg_dump created an empty backup"));
    }

    fs::rename(&temporary_path, &backup_path).map_err(backup_error)?;
    prune_old_backups(&backup_dir, RETAIN_BACKUPS)?;

    tracing::info!(backup = %backup_path.display(), "Database backup completed");
    Ok(())
}

fn resolve_pg_dump(configured: &str) -> PathBuf {
    let configured_path = Path::new(configured);
    if configured_path.components().count() > 1 {
        return configured_path.to_owned();
    }

    let path_candidates = std::env::var_os("PATH")
        .into_iter()
        .flat_map(|paths| std::env::split_paths(&paths).collect::<Vec<_>>())
        .flat_map(|directory| {
            let direct = directory.join(configured);
            #[cfg(windows)]
            let with_exe = directory.join(format!("{configured}.exe"));
            #[cfg(not(windows))]
            let with_exe = direct.clone();
            [direct, with_exe]
        });

    if let Some(candidate) = path_candidates.filter(|candidate| candidate.is_file()).next() {
        return candidate;
    }

    #[cfg(windows)]
    if configured == "pg_dump" {
        if let Some(program_files) = std::env::var_os("ProgramFiles") {
            let installations = PathBuf::from(program_files).join("PostgreSQL");
            if let Ok(versions) = fs::read_dir(installations) {
                let mut candidates = versions
                    .filter_map(Result::ok)
                    .map(|entry| entry.path().join("bin").join("pg_dump.exe"))
                    .filter(|path| path.is_file())
                    .collect::<Vec<_>>();
                candidates.sort_by_key(|path| {
                    path.parent()
                        .and_then(Path::parent)
                        .and_then(Path::file_name)
                        .and_then(|version| version.to_str())
                        .map(version_key)
                        .unwrap_or_default()
                });
                if let Some(candidate) = candidates.pop() {
                    return candidate;
                }
            }
        }
    }

    configured_path.to_owned()
}

#[cfg(windows)]
fn version_key(value: &str) -> Vec<u32> {
    value
        .split(|character: char| !character.is_ascii_digit())
        .filter_map(|part| part.parse().ok())
        .collect()
}

fn prune_old_backups(directory: &Path, keep: usize) -> laravel::Result<()> {
    let mut backups = fs::read_dir(directory)
        .map_err(backup_error)?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with("petcah-") && name.ends_with(".dump"))
        })
        .collect::<Vec<_>>();
    backups.sort();

    let expired_count = backups.len().saturating_sub(keep);
    for path in backups.into_iter().take(expired_count) {
        fs::remove_file(path).map_err(backup_error)?;
    }

    Ok(())
}

fn backup_error(error: impl std::fmt::Display) -> laravel::Error {
    laravel::Error::new(500, io::Error::other(error.to_string()))
}

#[cfg(unix)]
fn restrict_directory(directory: &Path) -> laravel::Result<()> {
    use std::os::unix::fs::PermissionsExt;

    fs::set_permissions(directory, fs::Permissions::from_mode(0o700)).map_err(backup_error)
}

#[cfg(not(unix))]
fn restrict_directory(_directory: &Path) -> laravel::Result<()> {
    Ok(())
}
