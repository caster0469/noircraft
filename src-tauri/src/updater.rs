#[tauri::command]
pub fn is_auto_update_supported() -> bool {
    if cfg!(target_os = "windows") || cfg!(target_os = "macos") {
        true
    } else if cfg!(target_os = "linux") {
        std::env::var_os("APPIMAGE").is_some_and(|value| !value.is_empty())
    } else {
        false
    }
}
