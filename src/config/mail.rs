use std::str::FromStr;

use laravel::mail::{Email, SentMessage, Transport};
use lettre::address::{Address as SmtpAddress, Envelope};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Tokio1Executor};

fn configuration_error(message: &str) -> laravel::Error {
    laravel::Error::new(
        500,
        std::io::Error::new(std::io::ErrorKind::InvalidInput, message.to_owned()),
    )
}

#[derive(Clone)]
pub struct SmtpSettings {
    pub host: Option<String>,
    pub port: Option<u16>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub encryption: Option<String>,
}

pub struct SmtpTransport {
    client: AsyncSmtpTransport<Tokio1Executor>,
}

impl SmtpTransport {
    pub fn connect(settings: SmtpSettings) -> laravel::Result<Self> {
        let host = settings
            .host
            .filter(|host| !host.trim().is_empty())
            .ok_or_else(|| configuration_error("MAIL_HOST must be configured when MAIL_MAILER=smtp"))?;
        let port = settings.port.unwrap_or(465);

        let mut builder = match settings.encryption.as_deref().map(str::to_ascii_lowercase).as_deref() {
            Some("ssl") => AsyncSmtpTransport::<Tokio1Executor>::relay(&host),
            Some("tls" | "starttls") => AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host),
            Some("") | None if port == 465 => AsyncSmtpTransport::<Tokio1Executor>::relay(&host),
            Some("") | None if port == 587 => AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host),
            _ => {
                return Err(configuration_error(
                    "MAIL_ENCRYPTION must be ssl, tls, or starttls for secure SMTP",
                ));
            }
        }
        .map_err(|error| laravel::Error::new(500, error))?
        .port(port);

        match (settings.username, settings.password) {
            (Some(username), Some(password)) if !username.is_empty() && !password.is_empty() => {
                builder = builder.credentials(Credentials::new(username, password));
            }
            (None, None) | (Some(_), Some(_)) => {}
            _ => {
                return Err(configuration_error(
                    "MAIL_USERNAME and MAIL_PASSWORD must be configured together",
                ));
            }
        }

        Ok(Self {
            client: builder.build(),
        })
    }
}

impl Transport for SmtpTransport {
    async fn send(&self, email: &Email) -> laravel::Result<SentMessage> {
        let from = SmtpAddress::from_str(email.from().email()).map_err(|error| laravel::Error::new(500, error))?;
        let recipients = email
            .to()
            .iter()
            .chain(email.cc())
            .chain(email.bcc())
            .map(|address| SmtpAddress::from_str(address.email()))
            .collect::<Result<Vec<_>, _>>()
            .map_err(|error| laravel::Error::new(500, error))?;
        let envelope = Envelope::new(Some(from), recipients).map_err(|error| laravel::Error::new(500, error))?;
        let mime = email.to_mime().await?;
        self.client
            .send_raw(&envelope, &mime)
            .await
            .map_err(|error| laravel::Error::new(503, error))?;

        Ok(SentMessage::default())
    }
}
