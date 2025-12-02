// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::State;
use std::path::PathBuf;
use std::fs;
use std::collections::HashMap;

// Define Snippet struct for Frontend (JSON)
#[derive(Debug, Serialize, Deserialize, Clone)]
struct Snippet {
    #[serde(default)]
    id: String,
    trigger: String,
    #[serde(default)]
    label: String,
    // No rename here, frontend expects "content"
    content: String,
    #[serde(default)]
    category: String,
    #[serde(rename = "type", default = "default_type")]
    snippet_type: String,
    #[serde(rename = "isFavorite", default)]
    is_favorite: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    vars: Option<Vec<serde_yaml::Value>>,
}

// Define Snippet struct for YAML (File I/O)
#[derive(Debug, Serialize, Deserialize, Clone)]
struct YamlSnippet {
    #[serde(default)]
    id: String,
    trigger: String,
    #[serde(default)]
    label: String,
    #[serde(rename = "replace")]
    content: String,
    #[serde(default)]
    category: String,
    #[serde(rename = "type", default = "default_type")]
    snippet_type: String,
    #[serde(rename = "isFavorite", default)]
    is_favorite: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    vars: Option<Vec<serde_yaml::Value>>,
}

impl From<YamlSnippet> for Snippet {
    fn from(y: YamlSnippet) -> Self {
        Snippet {
            id: y.id,
            trigger: y.trigger,
            label: y.label,
            content: y.content,
            category: y.category,
            snippet_type: y.snippet_type,
            is_favorite: y.is_favorite,
            vars: y.vars,
        }
    }
}

impl From<Snippet> for YamlSnippet {
    fn from(s: Snippet) -> Self {
        YamlSnippet {
            id: s.id,
            trigger: s.trigger,
            label: s.label,
            content: s.content,
            category: s.category,
            snippet_type: s.snippet_type,
            is_favorite: s.is_favorite,
            vars: s.vars,
        }
    }
}

fn default_type() -> String {
    "text".to_string()
}

#[derive(Debug, Serialize, Deserialize)]
struct MatchConfig {
    matches: Vec<YamlSnippet>,
}

// App state to hold snippets (mock database for now)
struct AppState {
    snippets: Mutex<Vec<Snippet>>,
    auth_token: Mutex<Option<String>>,
}

fn get_config_dir() -> Option<PathBuf> {
    if let Some(home_dir) = dirs::home_dir() {
        let config_loadfast_dir = home_dir.join(".loadfast");
        if config_loadfast_dir.is_dir() {
            return Some(config_loadfast_dir);
        }
        
        let home_config_loadfast_dir = home_dir.join(".config").join("loadfast");
        if home_config_loadfast_dir.is_dir() {
            return Some(home_config_loadfast_dir);
        }

        #[cfg(target_os = "macos")]
        {
            if let Some(library_dir) = home_dir.join("Library").join("Application Support").join("loadfast").into() {
                 if library_dir.is_dir() {
                    return Some(library_dir);
                }
            }
            
            // Legacy macOS location
            if let Some(preferences_dir) = dirs::preference_dir() {
                let loadfast_dir = preferences_dir.join("loadfast");
                if loadfast_dir.is_dir() {
                    return Some(loadfast_dir);
                }
            }
        }
    }
    
    // Fallback to default config dir
    dirs::config_dir().map(|d| d.join("loadfast"))
}

fn read_snippets_from_file(path: PathBuf) -> Vec<Snippet> {
    match fs::read_to_string(&path) {
        Ok(content) => {
            match serde_yaml::from_str::<MatchConfig>(&content) {
                Ok(config) => {
                    config.matches.into_iter().map(|mut s| {
                        if s.id.is_empty() {
                            s.id = uuid::Uuid::new_v4().to_string();
                        }
                        if s.label.is_empty() {
                            s.label = s.trigger.clone();
                        }
                        if s.category.is_empty() {
                            s.category = "General".to_string();
                        }
                        s.into()
                    }).collect()
                },
                Err(e) => {
                    eprintln!("Failed to parse YAML from {:?}: {}", path, e);
                    vec![]
                }
            }
        },
        Err(e) => {
            eprintln!("Failed to read file {:?}: {}", path, e);
            vec![]
        }
    }
}

fn write_snippets_to_file(path: PathBuf, snippets: Vec<Snippet>) {
    let yaml_snippets: Vec<YamlSnippet> = snippets.into_iter().map(|s| s.into()).collect();
    let config = MatchConfig { matches: yaml_snippets };
    if let Ok(content) = serde_yaml::to_string(&config) {
        if let Err(e) = fs::write(path, content) {
            eprintln!("Failed to write snippets: {}", e);
        }
    }
}

#[tauri::command]
fn get_snippets(state: State<AppState>) -> Vec<Snippet> {
    // In a real implementation, we might cache this or read fresh every time
    // For now, let's try to read from the real config file if it exists
    if let Some(config_dir) = get_config_dir() {
        let base_match_path = config_dir.join("match").join("base.yml");
        if base_match_path.exists() {
            println!("Reading snippets from {:?}", base_match_path);
            let snippets = read_snippets_from_file(base_match_path);
            // Update state cache
            let mut state_snippets = state.snippets.lock().unwrap();
            *state_snippets = snippets.clone();
            return snippets;
        }
    }
    
    // Fallback to in-memory state if file not found
    let snippets = state.snippets.lock().unwrap();
    snippets.clone()
}

#[tauri::command]
fn create_snippet(state: State<AppState>, snippet: Snippet) -> Snippet {
    let mut snippets = state.snippets.lock().unwrap();
    let mut new_snippet = snippet.clone();
    if new_snippet.id.is_empty() {
        new_snippet.id = uuid::Uuid::new_v4().to_string();
    }
    snippets.push(new_snippet.clone());
    
    // Write back to YAML file
    if let Some(config_dir) = get_config_dir() {
        let base_match_path = config_dir.join("match").join("base.yml");
        // Ensure directory exists
        if let Some(parent) = base_match_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        write_snippets_to_file(base_match_path, snippets.clone());
    }
    
    new_snippet
}

#[tauri::command]
fn update_snippet(state: State<AppState>, snippet: Snippet) -> Snippet {
    let mut snippets = state.snippets.lock().unwrap();
    if let Some(index) = snippets.iter().position(|s| s.id == snippet.id) {
        snippets[index] = snippet.clone();
    }
    
    // Write back to YAML file
    if let Some(config_dir) = get_config_dir() {
        let base_match_path = config_dir.join("match").join("base.yml");
        write_snippets_to_file(base_match_path, snippets.clone());
    }
    
    snippet
}

#[tauri::command]
fn delete_snippet(state: State<AppState>, id: String) {
    let mut snippets = state.snippets.lock().unwrap();
    snippets.retain(|s| s.id != id);
    
    // Write back to YAML file
    if let Some(config_dir) = get_config_dir() {
        let base_match_path = config_dir.join("match").join("base.yml");
        write_snippets_to_file(base_match_path, snippets.clone());
    }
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
    println!("Syncing snippets...");
    // Trigger loadfast daemon reload
    // We can try to run `loadfast cmd toggle` twice to force reload, or just rely on the daemon watching files.
    // Ideally, we should send a signal or use a specific reload command if available.
    // For now, let's assume the daemon watches the file, but we can try to run a command to be sure.
    
    // Attempt to run `loadfast service restart` or similar if needed, but file watch should handle it.
    // Let's just log for now as the daemon usually watches `match/base.yml`.
    
    // If we really want to force it, we could try:
    // std::process::Command::new("loadfast").arg("service").arg("restart").spawn();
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
