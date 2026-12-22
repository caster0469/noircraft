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
    #[serde(default)]
    pub blockstates_dir: Option<String>,
    #[serde(default)]
    pub textures_dir: Option<String>,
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
    pub mod_id: String,
    pub mod_name: String,
    pub mod_version: String,
    pub template_id: String,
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
    mod_version: &str,
) -> String {
    input
        .replace("{{mod_id}}", mod_id)
        .replace("{{mod_name}}", mod_name)
        .replace("{{package_name}}", package_name)
        .replace("{{main_class}}", main_class)
        .replace("{{mod_version}}", mod_version)
}

fn is_binary_asset(path: &Path) -> bool {
    matches!(
        path.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref(),
        Some("png" | "jpg" | "jpeg" | "gif" | "webp" | "ico" | "jar" | "zip" | "class")
    )
}

fn copy_template_dir(
    src_dir: &Path,
    template_root: &Path,
    dst_root: &Path,
    mod_id: &str,
    mod_name: &str,
    package_name: &str,
    main_class: &str,
    mod_version: &str,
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
                mod_version,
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

        if is_binary_asset(&src_path) {
            fs::copy(&src_path, &dst_path)
                .map_err(|e| format!("Failed to copy binary file {:?}: {}", dst_path, e))?;
        } else {
            match fs::read_to_string(&src_path) {
                Ok(raw) => {
                    let rendered = render_placeholders(
                        &raw,
                        mod_id,
                        mod_name,
                        package_name,
                        main_class,
                        mod_version,
                    );
                    fs::write(&dst_path, rendered)
                        .map_err(|e| format!("Failed to write file {:?}: {}", dst_path, e))?;
                }
                Err(_) => {
                    fs::copy(&src_path, &dst_path)
                        .map_err(|e| format!("Failed to copy file {:?}: {}", dst_path, e))?;
                }
            }
        }

        #[cfg(unix)]
        if dst_path.file_name().and_then(|n| n.to_str()) == Some("gradlew") {
            use std::os::unix::fs::PermissionsExt;
            let mut perms = fs::metadata(&dst_path)
                .map_err(|e| format!("Failed to read permissions for {:?}: {}", dst_path, e))?
                .permissions();
            perms.set_mode(0o755);
            fs::set_permissions(&dst_path, perms)
                .map_err(|e| format!("Failed to set executable permission on {:?}: {}", dst_path, e))?;
        }
    }

    Ok(())
}

#[tauri::command]
pub fn get_default_projects_dir(app: AppHandle) -> Result<String, String> {
    let home = app
        .path()
        .home_dir()
        .map_err(|e| format!("Failed to resolve user home directory: {}", e))?;
    Ok(home.join("NoirCraftProjects").to_string_lossy().to_string())
}

const DEFAULT_MOD_GITIGNORE: &str = r#"# Gradle
.gradle/
build/
run/
out/

# IDE
.idea/
*.iml
.vscode/
.settings/
.classpath
.project

# OS
.DS_Store
Thumbs.db
"#;

#[tauri::command]
pub fn create_mod_project(
    app: AppHandle,
    target_dir: String,
    extension_id: String,
    mod_id: String,
    mod_name: String,
    package_name: String,
    mod_version: Option<String>,
    template_id: Option<String>,
    init_git: Option<bool>,
) -> Result<ProjectCreatedResult, String> {
    let mod_name_trimmed = mod_name.trim();
    if mod_name_trimmed.is_empty() {
        return Err("Mod name cannot be empty".to_string());
    }
    let mod_id_clean = mod_id.trim();
    validate_mod_id(mod_id_clean)?;
    let package_clean = package_name.trim();
    validate_package_name(package_clean)?;

    let version_clean = mod_version
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .unwrap_or("1.0.0")
        .to_string();

    let template_clean = template_id
        .as_deref()
        .map(str::trim)
        .filter(|t| !t.is_empty())
        .unwrap_or("blank")
        .to_string();

    let dst_root = {
        let trimmed = target_dir.trim();
        if trimmed.is_empty() {
            let home = app
                .path()
                .home_dir()
                .map_err(|e| format!("Failed to resolve user home directory: {}", e))?;
            home.join("NoirCraftProjects").join(mod_id_clean)
        } else {
            PathBuf::from(trimmed)
        }
    };

    let ext_root = resolve_extensions_root(&app)?.join(&extension_id);
    if !ext_root.is_dir() {
        return Err(format!("Unknown target extension: {}", extension_id));
    }

    let base_template_dir = ext_root.join("templates/project");
    if !base_template_dir.is_dir() {
        return Err(format!(
            "Extension '{}' is missing templates/project",
            extension_id
        ));
    }

    fs::create_dir_all(&dst_root)
        .map_err(|e| format!("Failed to create project directory {:?}: {}", dst_root, e))?;

    let main_class = to_pascal_class_name(mod_name_trimmed, mod_id_clean);
    let mut main_file: Option<String> = None;

    copy_template_dir(
        &base_template_dir,
        &base_template_dir,
        &dst_root,
        mod_id_clean,
        mod_name_trimmed,
        package_clean,
        &main_class,
        &version_clean,
        &mut main_file,
    )?;

    if template_clean != "blank" {
        let overlay_dir = ext_root.join("templates").join(&template_clean);
        if !overlay_dir.is_dir() {
            return Err(format!(
                "Unknown template '{}' for extension '{}'",
                template_clean, extension_id
            ));
        }
        copy_template_dir(
            &overlay_dir,
            &overlay_dir,
            &dst_root,
            mod_id_clean,
            mod_name_trimmed,
            package_clean,
            &main_class,
            &version_clean,
            &mut main_file,
        )?;
    }

    crate::gradle::ensure_gradle_wrapper_jar_sync(&dst_root)?;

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
                if let Some(bs_tpl) = &paths.blockstates_dir {
                    let _ = fs::create_dir_all(dst_root.join(bs_tpl.replace("{modid}", mod_id_clean)));
                }
                if let Some(tex_tpl) = &paths.textures_dir {
                    let tex_full = dst_root.join(tex_tpl.replace("{modid}", mod_id_clean));
                    let _ = fs::create_dir_all(tex_full.join("item"));
                    let _ = fs::create_dir_all(tex_full.join("block"));
                }
            }
        }
    }

    if init_git.unwrap_or(false) {
        let gitignore_path = dst_root.join(".gitignore");
        if !gitignore_path.exists() {
            fs::write(&gitignore_path, DEFAULT_MOD_GITIGNORE)
                .map_err(|e| format!("Failed to write .gitignore: {}", e))?;
        }
        let status = std::process::Command::new("git")
            .arg("init")
            .current_dir(&dst_root)
            .output()
            .map_err(|e| format!("Failed to run git init: {}", e))?;
        if !status.status.success() {
            let stderr = String::from_utf8_lossy(&status.stderr);
            return Err(format!("git init failed: {}", stderr.trim()));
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
        mod_id: mod_id_clean.to_string(),
        mod_name: mod_name_trimmed.to_string(),
        mod_version: version_clean,
        template_id: template_clean,
    })
}
