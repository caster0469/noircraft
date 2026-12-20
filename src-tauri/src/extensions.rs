use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionTask {
    pub id: String,
    pub label: String,
    pub gradle_task: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionPaths {
    pub mods_toml: String,
    pub recipes_dir: String,
    pub models_dir: String,
    pub lang_dir: String,
    pub java_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionInfo {
    pub id: String,
    pub name: String,
    pub loader: String,
    pub mc_version: String,
    pub loader_version: String,
    pub java_version: u32,
    pub tasks: Vec<ExtensionTask>,
    pub paths: Option<ExtensionPaths>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectCreatedResult {
    pub project_dir: String,
    pub main_file: String,
}

fn resolve_extensions_root(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(resource_dir) = app.path().resource_dir() {
        let bundled = resource_dir.join("extensions");
        if bundled.is_dir() {
            return Ok(bundled);
        }
    }

    let manifest_rel = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../extensions");
    if manifest_rel.is_dir() {
        return Ok(manifest_rel);
    }

    if let Ok(cwd) = std::env::current_dir() {
        let cwd_ext = cwd.join("extensions");
        if cwd_ext.is_dir() {
            return Ok(cwd_ext);
        }
    }

    Err("Could not locate bundled extensions directory".to_string())
}

#[tauri::command]
pub fn list_target_extensions(app: AppHandle) -> Result<Vec<ExtensionInfo>, String> {
    let root = resolve_extensions_root(&app)?;
    let entries = fs::read_dir(&root)
        .map_err(|e| format!("Failed to read extensions directory {:?}: {}", root, e))?;

    let mut result = Vec::new();
    for entry in entries.flatten() {
        let dir = entry.path();
        if !dir.is_dir() {
            continue;
        }
        let manifest_path = dir.join("extension.json");
        if !manifest_path.is_file() {
            continue;
        }
        let raw = fs::read_to_string(&manifest_path)
            .map_err(|e| format!("Failed to read {:?}: {}", manifest_path, e))?;
        let mut info: ExtensionInfo = serde_json::from_str(&raw)
            .map_err(|e| format!("Invalid extension.json in {:?}: {}", dir, e))?;

        let paths_file = dir.join("paths.json");
        if paths_file.is_file() {
            if let Ok(paths_raw) = fs::read_to_string(&paths_file) {
                if let Ok(paths) = serde_json::from_str::<ExtensionPaths>(&paths_raw) {
                    info.paths = Some(paths);
                }
            }
        }

        result.push(info);
    }

    result.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(result)
}

fn validate_mod_id(mod_id: &str) -> Result<(), String> {
    let bytes = mod_id.as_bytes();
    if bytes.len() < 2 || bytes.len() > 64 {
        return Err("Mod ID must be between 2 and 64 characters".to_string());
    }
    if !bytes[0].is_ascii_lowercase() {
        return Err("Mod ID must start with a lowercase ASCII letter".to_string());
    }
    if !bytes
        .iter()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || *b == b'_')
    {
        return Err("Mod ID may only contain lowercase letters, digits, and '_'".to_string());
    }
    Ok(())
}

fn validate_package_name(package_name: &str) -> Result<(), String> {
    if package_name.is_empty() {
        return Err("Package name cannot be empty".to_string());
    }
    for segment in package_name.split('.') {
        if segment.is_empty() {
            return Err("Package name contains an empty segment".to_string());
        }
        let mut chars = segment.chars();
        let first = chars.next().unwrap();
        if !first.is_ascii_alphabetic() && first != '_' {
            return Err(format!("Invalid package segment '{}'", segment));
        }
        if !chars.all(|c| c.is_ascii_alphanumeric() || c == '_') {
            return Err(format!("Invalid package segment '{}'", segment));
        }
    }
    Ok(())
}

fn to_pascal_class_name(mod_name: &str, mod_id: &str) -> String {
    let source = if mod_name.trim().is_empty() {
        mod_id
    } else {
        mod_name
    };
    let mut out = String::new();
    for word in source.split(|c: char| !c.is_ascii_alphanumeric()) {
        if word.is_empty() {
            continue;
        }
        let mut chars = word.chars();
        if let Some(first) = chars.next() {
            out.push(first.to_ascii_uppercase());
            out.extend(chars);
        }
    }
    if out.is_empty() || out.chars().next().unwrap().is_ascii_digit() {
        format!("Mod{}", out)
    } else {
        out
    }
}

fn render_placeholders(
    input: &str,
    mod_id: &str,
    mod_name: &str,
    package_name: &str,
    main_class: &str,
) -> String {
    input
        .replace("{{mod_id}}", mod_id)
        .replace("{{mod_name}}", mod_name)
        .replace("{{package_name}}", package_name)
        .replace("{{main_class}}", main_class)
}

fn copy_template_dir(
    src_dir: &Path,
    template_root: &Path,
    dst_root: &Path,
    mod_id: &str,
    mod_name: &str,
    package_name: &str,
    main_class: &str,
    main_file_out: &mut Option<String>,
) -> Result<(), String> {
    let entries = fs::read_dir(src_dir)
        .map_err(|e| format!("Failed to read template dir {:?}: {}", src_dir, e))?;

    for entry in entries.flatten() {
        let src_path = entry.path();
        let rel_path = src_path
            .strip_prefix(template_root)
            .map_err(|e| e.to_string())?;

        if src_path.is_dir() {
            copy_template_dir(
                &src_path,
                template_root,
                dst_root,
                mod_id,
                mod_name,
                package_name,
                main_class,
                main_file_out,
            )?;
            continue;
        }

        let rel_str = rel_path.to_string_lossy().replace('\\', "/");
        let dst_path = if rel_str == "src/main/java/MainMod.java.tmpl" {
            let pkg_rel = package_name.replace('.', "/");
            let java_path = dst_root
                .join("src/main/java")
                .join(pkg_rel)
                .join(format!("{}.java", main_class));
            *main_file_out = Some(java_path.to_string_lossy().to_string());
            java_path
        } else {
            let remapped = rel_str.replace("assets/mod_id/", &format!("assets/{}/", mod_id));
            dst_root.join(remapped)
        };

        if let Some(parent) = dst_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create directory {:?}: {}", parent, e))?;
        }

        let raw = fs::read_to_string(&src_path)
            .map_err(|e| format!("Failed to read template file {:?}: {}", src_path, e))?;
        let rendered = render_placeholders(&raw, mod_id, mod_name, package_name, main_class);
        fs::write(&dst_path, rendered)
            .map_err(|e| format!("Failed to write file {:?}: {}", dst_path, e))?;
    }

    Ok(())
}

#[tauri::command]
pub fn create_mod_project(
    app: AppHandle,
    target_dir: String,
    extension_id: String,
    mod_id: String,
    mod_name: String,
    package_name: String,
) -> Result<ProjectCreatedResult, String> {
    let target_trimmed = target_dir.trim();
    if target_trimmed.is_empty() {
        return Err("Target directory cannot be empty".to_string());
    }
    let mod_name_trimmed = mod_name.trim();
    if mod_name_trimmed.is_empty() {
        return Err("Mod name cannot be empty".to_string());
    }
    validate_mod_id(mod_id.trim())?;
    validate_package_name(package_name.trim())?;

    let ext_root = resolve_extensions_root(&app)?.join(&extension_id);
    if !ext_root.is_dir() {
        return Err(format!("Unknown target extension: {}", extension_id));
    }

    let template_dir = ext_root.join("templates/project");
    if !template_dir.is_dir() {
        return Err(format!(
            "Extension '{}' is missing templates/project",
            extension_id
        ));
    }

    let dst_root = PathBuf::from(target_trimmed);
    fs::create_dir_all(&dst_root)
        .map_err(|e| format!("Failed to create project directory {:?}: {}", dst_root, e))?;

    let mod_id_clean = mod_id.trim();
    let package_clean = package_name.trim();
    let main_class = to_pascal_class_name(mod_name_trimmed, mod_id_clean);
    let mut main_file: Option<String> = None;

    copy_template_dir(
        &template_dir,
        &template_dir,
        &dst_root,
        mod_id_clean,
        mod_name_trimmed,
        package_clean,
        &main_class,
        &mut main_file,
    )?;

    // Ensure standard mod directories declared in paths.json exist.
    let paths_file = ext_root.join("paths.json");
    if paths_file.is_file() {
        if let Ok(paths_raw) = fs::read_to_string(&paths_file) {
            if let Ok(paths) = serde_json::from_str::<ExtensionPaths>(&paths_raw) {
                for dir_tpl in [&paths.recipes_dir, &paths.models_dir, &paths.lang_dir] {
                    let resolved = dir_tpl.replace("{modid}", mod_id_clean);
                    let full = dst_root.join(&resolved);
                    fs::create_dir_all(&full).map_err(|e| {
                        format!("Failed to create mod path {:?}: {}", full, e)
                    })?;
                }
                let models_full = dst_root.join(paths.models_dir.replace("{modid}", mod_id_clean));
                let _ = fs::create_dir_all(models_full.join("item"));
                let _ = fs::create_dir_all(models_full.join("block"));
            }
        }
    }

    let resolved_main = main_file.unwrap_or_else(|| {
        dst_root
            .join("build.gradle")
            .to_string_lossy()
            .to_string()
    });

    Ok(ProjectCreatedResult {
        project_dir: dst_root.to_string_lossy().to_string(),
        main_file: resolved_main,
    })
}
