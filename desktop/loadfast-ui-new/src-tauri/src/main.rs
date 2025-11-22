// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::State;

// Define Snippet struct matching the frontend interface
#[derive(Debug, Serialize, Deserialize, Clone)]
struct Snippet {
    id: String,
    trigger: String,
    label: String,
    content: String,
    category: String,
    #[serde(rename = "type")]
    snippet_type: String,
    #[serde(rename = "isFavorite")]
    is_favorite: bool,
}

// App state to hold snippets (mock database for now)
struct AppState {
    snippets: Mutex<Vec<Snippet>>,
    auth_token: Mutex<Option<String>>,
}

#[tauri::command]
fn get_snippets(state: State<AppState>) -> Vec<Snippet> {
    let snippets = state.snippets.lock().unwrap();
    snippets.clone()
}

#[tauri::command]
fn create_snippet(state: State<AppState>, snippet: Snippet) -> Snippet {
    let mut snippets = state.snippets.lock().unwrap();
    // In a real app, we'd generate an ID here if not provided, but for now we assume it's passed or handled
    // Actually, the frontend passes Omit<Snippet, "id">, so we should handle ID generation.
    // But for simplicity in this mock, let's assume the frontend sends a full object or we just append.
    // Wait, the frontend sends `Omit<Snippet, "id">` to `createSnippet` in adapter, but `invoke` args must match.
    // Let's adjust the command signature or the frontend call.
    // The frontend adapter calls `invoke("create_snippet", { snippet })`.
    // If the frontend sends an object without ID, this struct deserialization might fail if ID is required.
    // Let's make ID optional in input or generate it.
    
    // For now, let's just append and return.
    // We'll clone the input snippet. If it has no ID (empty string), we generate one.
    let mut new_snippet = snippet.clone();
    if new_snippet.id.is_empty() {
        new_snippet.id = uuid::Uuid::new_v4().to_string();
    }
    
    snippets.push(new_snippet.clone());
    new_snippet
}

#[tauri::command]
fn update_snippet(state: State<AppState>, snippet: Snippet) -> Snippet {
    let mut snippets = state.snippets.lock().unwrap();
    if let Some(index) = snippets.iter().position(|s| s.id == snippet.id) {
        snippets[index] = snippet.clone();
    }
    snippet
}

#[tauri::command]
fn delete_snippet(state: State<AppState>, id: String) {
    let mut snippets = state.snippets.lock().unwrap();
    snippets.retain(|s| s.id != id);
}

#[tauri::command]
fn get_auth_token(state: State<AppState>) -> Option<String> {
    let token = state.auth_token.lock().unwrap();
    token.clone()
}

#[tauri::command]
fn set_auth_token(state: State<AppState>, token: String) {
    let mut auth_token = state.auth_token.lock().unwrap();
    *auth_token = Some(token);
}

#[tauri::command]
async fn open_url(url: String) {
    if let Err(e) = open::that(url) {
        eprintln!("Failed to open URL: {}", e);
    }
}

#[tauri::command]
fn sync_snippets() {
    // Mock sync for now
    println!("Syncing snippets...");
}

fn main() {
    tauri::Builder::default()
        .manage(AppState {
            snippets: Mutex::new(vec![]),
            auth_token: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            get_snippets,
            create_snippet,
            update_snippet,
            delete_snippet,
            get_auth_token,
            set_auth_token,
            open_url,
            sync_snippets
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
