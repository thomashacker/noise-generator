/// Write raw PNG bytes (rendered by the frontend WebGL shader) to the given path.
#[tauri::command]
pub fn save_file(path: String, data: Vec<u8>) -> Result<(), String> {
    std::fs::write(&path, &data).map_err(|e| e.to_string())
}
