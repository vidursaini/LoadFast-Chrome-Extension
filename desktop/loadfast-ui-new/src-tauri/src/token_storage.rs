/*
 * LoadFast Secure Token Storage (Tauri Adapter)
 *
 * Handles secure storage of JWT tokens using platform-specific credential managers
 */

use std::io;
use thiserror::Error;

#[cfg(target_os = "macos")]
use security_framework::passwords::{delete_generic_password, get_generic_password, set_generic_password};

const SERVICE_NAME: &str = "LoadFast";
const TOKEN_ACCOUNT: &str = "api_token";

#[derive(Error, Debug)]
pub enum TokenStorageError {
    #[error("Token not found")]
    NotFound,

    #[error("Failed to store token: {0}")]
    StoreFailed(String),

    #[error("Failed to retrieve token: {0}")]
    RetrieveFailed(String),

    #[error("Failed to delete token: {0}")]
    DeleteFailed(String),

    #[error("IO error: {0}")]
    IoError(#[from] io::Error),
}

pub type Result<T> = std::result::Result<T, TokenStorageError>;

/// Store JWT token securely in system credential manager
pub fn store_token(token: &str) -> Result<()> {
    #[cfg(target_os = "macos")]
    {
        set_generic_password(SERVICE_NAME, TOKEN_ACCOUNT, token.as_bytes())
            .map_err(|e| TokenStorageError::StoreFailed(e.to_string()))?;
        println!("[LoadFast] Token stored securely in macOS Keychain");
        Ok(())
    }

    #[cfg(not(target_os = "macos"))]
    {
        println!("[LoadFast] Token storage not implemented for this OS");
        Ok(())
    }
}

/// Retrieve JWT token from system credential manager
pub fn retrieve_token() -> Result<String> {
    #[cfg(target_os = "macos")]
    {
        let password = get_generic_password(SERVICE_NAME, TOKEN_ACCOUNT)
            .map_err(|e| {
                if e.to_string().contains("not found") {
                    TokenStorageError::NotFound
                } else {
                    TokenStorageError::RetrieveFailed(e.to_string())
                }
            })?;

        String::from_utf8(password.to_vec())
            .map_err(|e| TokenStorageError::RetrieveFailed(e.to_string()))
    }

    #[cfg(not(target_os = "macos"))]
    {
        Err(TokenStorageError::NotFound)
    }
}

/// Delete JWT token from system credential manager
pub fn delete_token() -> Result<()> {
    #[cfg(target_os = "macos")]
    {
        delete_generic_password(SERVICE_NAME, TOKEN_ACCOUNT)
            .map_err(|e| {
                if e.to_string().contains("not found") {
                    TokenStorageError::NotFound
                } else {
                    TokenStorageError::DeleteFailed(e.to_string())
                }
            })?;

        println!("[LoadFast] Token deleted from macOS Keychain");
        Ok(())
    }

    #[cfg(not(target_os = "macos"))]
    {
        Ok(())
    }
}
