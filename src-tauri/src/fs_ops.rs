use serde::Serialize;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileTreeNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Vec<FileTreeNode>,
}

const IGNORED_DIRS: &[&str] = &[".git", ".gradle", "build", "run", "target", "node_modules"];

fn build_tree(dir: &Path) -> Result<FileTreeNode, String> {
    let name = dir
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| dir.to_string_lossy().to_string());

    let mut children = Vec::new();
    let entries = fs::read_dir(dir)
        .map_err(|e| format!("Failed to read directory {:?}: {}", dir, e))?;

    for entry in entries.flatten() {
        let path = entry.path();
        let entry_name = entry.file_name().to_string_lossy().to_string();
        let is_dir = path.is_dir();

        if is_dir && IGNORED_DIRS.contains(&entry_name.as_str()) {
            continue;
        }

        if is_dir {
            children.push(build_tree(&path)?);
        } else {
            children.push(FileTreeNode {
                name: entry_name,
                path: path.to_string_lossy().to_string(),
                is_dir: false,
                children: Vec::new(),
            });
        }
    }

    children.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(FileTreeNode {
        name,
        path: dir.to_string_lossy().to_string(),
        is_dir: true,
        children,
    })
}

#[tauri::command]
pub fn read_dir_tree(root_dir: String) -> Result<FileTreeNode, String> {
    let path = Path::new(root_dir.trim());
    if !path.is_dir() {
        return Err(format!("Directory does not exist: {}", root_dir));
    }
    build_tree(path)
}

#[tauri::command]
pub fn read_file(path: String) -> Result<String, String> {
    fs::read_to_string(path.trim()).map_err(|e| format!("Failed to read file {}: {}", path, e))
}

#[tauri::command]
pub fn write_file(path: String, content: String) -> Result<(), String> {
    let target = Path::new(path.trim());
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent directory {:?}: {}", parent, e))?;
    }
    fs::write(target, content).map_err(|e| format!("Failed to write file {}: {}", path, e))
}
