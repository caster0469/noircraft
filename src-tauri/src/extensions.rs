use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, BufReader, Read, Write};
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const DEFAULT_REGISTRY_URL: &str =
    "https://raw.githubusercontent.com/caster0469/noircraft/main/registry/registry.json";
const BUNDLED_REGISTRY_JSON: &str = include_str!("../../registry/registry.json");
const EXTENSION_META_FILE: &str = ".noircraft-meta.json";
const REGISTRY_TIMEOUT_SECS: u64 = 8;
const DOWNLOAD_TIMEOUT_SECS: u64 = 30;
const MAX_ZIP_BYTES: u64 = 64 * 1024 * 1024;
const MAX_EXTRACTED_BYTES: u64 = 128 * 1024 * 1024;
const MAX_ZIP_ENTRIES: usize = 4096;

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
    #[serde(default)]
    pub version: Option<String>,
    #[serde(default)]
    pub author: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub repo_url: Option<String>,
    #[serde(default)]
    pub tier: Option<String>,
    #[serde(default)]
    pub source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegistryExtensionEntry {
    pub id: String,
    pub name: String,
    pub description: String,
    pub loader: String,
    pub mc_version: String,
    pub java_version: u32,
    pub tier: String,
    pub author: String,
    pub repo_url: String,
    pub download_url: String,
    pub version: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionRegistryResult {
    pub entries: Vec<RegistryExtensionEntry>,
    pub source: String,
    pub registry_url: String,
    pub fallback_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExtensionMeta {
    tier: String,
    #[serde(default)]
    source_url: Option<String>,
    #[serde(default)]
    installed_at: Option<u64>,
}

struct TempDirGuard(PathBuf);

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        if self.0.exists() {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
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

fn resolve_user_extensions_root(app: &AppHandle) -> Result<PathBuf, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {}", e))?;
    Ok(data_dir.join("extensions"))
}

fn resolve_bundled_registry_path(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(resource_dir) = app.path().resource_dir() {
        let bundled = resource_dir.join("registry/registry.json");
        if bundled.is_file() {
            return Some(bundled);
        }
    }

    let manifest_rel = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../registry/registry.json");
    if manifest_rel.is_file() {
        return Some(manifest_rel);
    }

    if let Ok(cwd) = std::env::current_dir() {
        let cwd_reg = cwd.join("registry/registry.json");
        if cwd_reg.is_file() {
            return Some(cwd_reg);
        }
    }

    None
}

fn load_bundled_registry(app: &AppHandle) -> Result<Vec<RegistryExtensionEntry>, String> {
    if let Some(path) = resolve_bundled_registry_path(app) {
        if let Ok(raw) = fs::read_to_string(&path) {
            if let Ok(entries) = serde_json::from_str::<Vec<RegistryExtensionEntry>>(&raw) {
                return Ok(entries);
            }
        }
    }

    serde_json::from_str::<Vec<RegistryExtensionEntry>>(BUNDLED_REGISTRY_JSON)
        .map_err(|e| format!("Failed to parse bundled registry.json: {}", e))
}

fn normalize_tier(tier: Option<&str>) -> String {
    match tier.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
        Some("official") => "official".to_string(),
        Some("verified") => "verified".to_string(),
        _ => "community".to_string(),
    }
}

fn validate_extension_id(id: &str) -> Result<(), String> {
    let bytes = id.as_bytes();
    if bytes.len() < 2 || bytes.len() > 64 {
        return Err("拡張機能 ID は 2〜64 文字で指定してください".to_string());
    }
    if !bytes[0].is_ascii_alphanumeric() {
        return Err("拡張機能 ID は半角英数字で始まる必要があります".to_string());
    }
    if id.ends_with('.') || id.contains("..") {
        return Err(
            "拡張機能 ID の末尾にドット (.) や連続するドット (..) は使用できません".to_string(),
        );
    }
    if !bytes
        .iter()
        .all(|b| {
            b.is_ascii_lowercase() || b.is_ascii_digit() || *b == b'-' || *b == b'_' || *b == b'.'
        })
    {
        return Err(
            "拡張機能 ID には半角英小文字・数字・ハイフン・アンダースコア・ドットのみ使用できます"
                .to_string(),
        );
    }
    Ok(())
}

fn validate_relative_path(field: &str, value: &str) -> Result<(), String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(format!("paths.json の '{}' が空です", field));
    }
    let normalized = trimmed.replace('\\', "/");
    if normalized.starts_with('/') {
        return Err(format!("paths.json の '{}' は相対パスである必要があります", field));
    }
    let path = Path::new(&normalized);
    for comp in path.components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!(
                    "paths.json の '{}' に不正なパス要素が含まれています: {}",
                    field, value
                ));
            }
            _ => {}
        }
    }
    Ok(())
}

fn read_extension_from_dir(dir: &Path, source: &str) -> Result<ExtensionInfo, String> {
    let manifest_path = dir.join("extension.json");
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

    info.source = Some(source.to_string());

    if source == "bundled" {
        info.tier = Some(normalize_tier(info.tier.as_deref().or(Some("official"))));
    } else {
        let meta_path = dir.join(EXTENSION_META_FILE);
        let meta_tier = fs::read_to_string(&meta_path)
            .ok()
            .and_then(|s| serde_json::from_str::<ExtensionMeta>(&s).ok())
            .map(|m| m.tier);
        info.tier = Some(normalize_tier(meta_tier.as_deref()));
    }

    Ok(info)
}

fn is_bundled_extension(app: &AppHandle, extension_id: &str) -> bool {
    if extension_id == "forge-1.20.1" {
        return true;
    }
    if let Ok(root) = resolve_extensions_root(app) {
        let candidate = root.join(extension_id);
        if candidate.is_dir() && candidate.join("extension.json").is_file() {
            return true;
        }
    }
    false
}

fn resolve_extension_dir(app: &AppHandle, extension_id: &str) -> Result<PathBuf, String> {
    validate_extension_id(extension_id)?;

    if let Ok(bundled_root) = resolve_extensions_root(app) {
        let bundled = bundled_root.join(extension_id);
        if bundled.is_dir() && bundled.join("extension.json").is_file() {
            return Ok(bundled);
        }
    }

    if let Ok(user_root) = resolve_user_extensions_root(app) {
        let user_dir = user_root.join(extension_id);
        if user_dir.is_dir() && user_dir.join("extension.json").is_file() {
            return Ok(user_dir);
        }
    }

    Err(format!("Unknown target extension: {}", extension_id))
}

#[tauri::command]
pub fn list_target_extensions(app: AppHandle) -> Result<Vec<ExtensionInfo>, String> {
    let mut result = Vec::new();
    let mut seen_ids = HashSet::new();

    // Bundled extensions take precedence over user extensions.
    let bundled_root = resolve_extensions_root(&app)?;
    let bundled_entries = fs::read_dir(&bundled_root)
        .map_err(|e| format!("Failed to read extensions directory {:?}: {}", bundled_root, e))?;

    for entry in bundled_entries.flatten() {
        let dir = entry.path();
        if !dir.is_dir() || !dir.join("extension.json").is_file() {
            continue;
        }
        let info = read_extension_from_dir(&dir, "bundled")?;
        seen_ids.insert(info.id.clone());
        result.push(info);
    }

    // Include user-installed extensions from app_data_dir()/extensions/.
    if let Ok(user_root) = resolve_user_extensions_root(&app) {
        if user_root.is_dir() {
            if let Ok(user_entries) = fs::read_dir(&user_root) {
                for entry in user_entries.flatten() {
                    let dir = entry.path();
                    if !dir.is_dir() {
                        continue;
                    }
                    if let Some(name) = dir.file_name().and_then(|n| n.to_str()) {
                        if name.starts_with('.') {
                            continue;
                        }
                    }
                    if !dir.join("extension.json").is_file() {
                        continue;
                    }
                    if let Ok(info) = read_extension_from_dir(&dir, "user") {
                        if seen_ids.insert(info.id.clone()) {
                            result.push(info);
                        }
                    }
                }
            }
        }
    }

    result.sort_by(|a, b| {
        let rank = |ext: &ExtensionInfo| match ext.source.as_deref() {
            Some("bundled") => 0,
            _ => 1,
        };
        rank(a).cmp(&rank(b)).then_with(|| a.id.cmp(&b.id))
    });
    Ok(result)
}

fn validate_extension_dir(dir: &Path) -> Result<(ExtensionInfo, ExtensionPaths), String> {
    let manifest_path = dir.join("extension.json");
    if !manifest_path.is_file() {
        return Err("extension.json が見つかりません".to_string());
    }
    let paths_path = dir.join("paths.json");
    if !paths_path.is_file() {
        return Err("paths.json が見つかりません".to_string());
    }

    let raw = fs::read_to_string(&manifest_path)
        .map_err(|e| format!("extension.json の読み込みに失敗しました: {}", e))?;
    let info: ExtensionInfo = serde_json::from_str(&raw)
        .map_err(|e| format!("extension.json の形式が不正です: {}", e))?;

    validate_extension_id(&info.id)?;
    if info.name.trim().is_empty() {
        return Err("extension.json の 'name' が空です".to_string());
    }
    if info.loader.trim().is_empty() {
        return Err("extension.json の 'loader' が空です".to_string());
    }
    if info.mc_version.trim().is_empty() {
        return Err("extension.json の 'mcVersion' が空です".to_string());
    }
    if info.loader_version.trim().is_empty() {
        return Err("extension.json の 'loaderVersion' が空です".to_string());
    }
    if info.java_version < 8 || info.java_version > 99 {
        return Err(format!(
            "extension.json の 'javaVersion' が不正です: {}",
            info.java_version
        ));
    }

    let paths_raw = fs::read_to_string(&paths_path)
        .map_err(|e| format!("paths.json の読み込みに失敗しました: {}", e))?;
    let paths: ExtensionPaths = serde_json::from_str(&paths_raw)
        .map_err(|e| format!("paths.json の形式が不正です: {}", e))?;

    validate_relative_path("modsToml", &paths.mods_toml)?;
    validate_relative_path("recipesDir", &paths.recipes_dir)?;
    validate_relative_path("modelsDir", &paths.models_dir)?;
    validate_relative_path("langDir", &paths.lang_dir)?;
    validate_relative_path("javaDir", &paths.java_dir)?;
    if let Some(bs) = &paths.blockstates_dir {
        validate_relative_path("blockstatesDir", bs)?;
    }
    if let Some(tx) = &paths.textures_dir {
        validate_relative_path("texturesDir", tx)?;
    }

    Ok((info, paths))
}

fn find_extension_root(staging_dir: &Path) -> Result<PathBuf, String> {
    if staging_dir.join("extension.json").is_file() {
        return Ok(staging_dir.to_path_buf());
    }

    let mut candidates = Vec::new();
    let entries = fs::read_dir(staging_dir)
        .map_err(|e| format!("展開ディレクトリの読み込みに失敗しました: {}", e))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() && path.join("extension.json").is_file() {
            candidates.push(path);
        }
    }

    if candidates.len() == 1 {
        return Ok(candidates.remove(0));
    }
    if candidates.is_empty() {
        return Err("ZIP 内に extension.json が見つかりません".to_string());
    }
    Err("ZIP 内に複数の extension.json が見つかりました".to_string())
}

fn safe_extract_zip(zip_path: &Path, dest_dir: &Path) -> Result<(), String> {
    let file = File::open(zip_path)
        .map_err(|e| format!("ZIP ファイルを開けませんでした: {}", e))?;
    let mut archive = zip::ZipArchive::new(BufReader::new(file))
        .map_err(|e| format!("ZIP アーカイブの解析に失敗しました: {}", e))?;

    if archive.len() > MAX_ZIP_ENTRIES {
        return Err(format!(
            "ZIP 内のエントリ数が上限 ({}) を超えています",
            MAX_ZIP_ENTRIES
        ));
    }

    fs::create_dir_all(dest_dir)
        .map_err(|e| format!("展開先ディレクトリの作成に失敗しました: {}", e))?;

    let mut total_written: u64 = 0;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("ZIP エントリの読み込みに失敗しました: {}", e))?;

        let raw_name = entry.name().to_string();
        if raw_name.contains('\\') {
            return Err(format!(
                "ZIP エントリに不正なパス区切り文字が含まれています: {}",
                raw_name
            ));
        }

        // Reject symbolic links to prevent symlink-based escapes.
        if let Some(mode) = entry.unix_mode() {
            if (mode & 0o170000) == 0o120000 {
                return Err(format!(
                    "ZIP 内のシンボリックリンクは許可されていません: {}",
                    raw_name
                ));
            }
        }

        let enclosed = entry
            .enclosed_name()
            .ok_or_else(|| format!("不正な ZIP エントリパスを拒否しました (zip-slip 対策): {}", raw_name))?;

        for comp in enclosed.components() {
            if matches!(
                comp,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            ) {
                return Err(format!(
                    "不正な ZIP エントリパスを拒否しました (zip-slip 対策): {}",
                    raw_name
                ));
            }
        }

        let out_path = dest_dir.join(&enclosed);
        if entry.is_dir() {
            fs::create_dir_all(&out_path)
                .map_err(|e| format!("ディレクトリの作成に失敗しました: {}", e))?;
            continue;
        }

        if let Some(parent) = out_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("親ディレクトリの作成に失敗しました: {}", e))?;
        }

        let mut out_file = File::create(&out_path)
            .map_err(|e| format!("ファイルの作成に失敗しました: {}", e))?;

        let remaining = MAX_EXTRACTED_BYTES.saturating_sub(total_written);
        let mut limited = entry.by_ref().take(remaining.saturating_add(1));
        let written = io::copy(&mut limited, &mut out_file)
            .map_err(|e| format!("ファイルの展開に失敗しました: {}", e))?;

        total_written = total_written.saturating_add(written);
        if total_written > MAX_EXTRACTED_BYTES {
            return Err("展開後の合計サイズが上限 (128MB) を超えました".to_string());
        }

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let file_name = out_path.file_name().and_then(|n| n.to_str());
            if let Some(mode) = entry.unix_mode() {
                if (mode & 0o111) != 0 || file_name == Some("gradlew") {
                    let _ = fs::set_permissions(&out_path, fs::Permissions::from_mode(0o755));
                }
            } else if file_name == Some("gradlew") {
                let _ = fs::set_permissions(&out_path, fs::Permissions::from_mode(0o755));
            }
        }
    }

    Ok(())
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst)
        .map_err(|e| format!("ディレクトリの作成に失敗しました {:?}: {}", dst, e))?;
    let entries = fs::read_dir(src)
        .map_err(|e| format!("ディレクトリの読み込みに失敗しました {:?}: {}", src, e))?;
    for entry in entries.flatten() {
        let from = entry.path();
        let file_name = entry.file_name();
        let to = dst.join(&file_name);
        if from.is_dir() {
            copy_dir_recursive(&from, &to)?;
        } else {
            fs::copy(&from, &to)
                .map_err(|e| format!("ファイルのコピーに失敗しました {:?}: {}", to, e))?;
            #[cfg(unix)]
            if let Ok(meta) = fs::metadata(&from) {
                let _ = fs::set_permissions(&to, meta.permissions());
            }
        }
    }
    Ok(())
}

fn create_staging_dir(user_root: &Path, label: &str) -> Result<PathBuf, String> {
    fs::create_dir_all(user_root)
        .map_err(|e| format!("拡張機能ディレクトリの作成に失敗しました: {}", e))?;
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let staging = user_root.join(format!(".staging-{}-{}-{}", label, std::process::id(), ts));
    fs::create_dir_all(&staging)
        .map_err(|e| format!("一時ディレクトリの作成に失敗しました: {}", e))?;
    Ok(staging)
}

fn install_from_zip_path_sync(
    app: &AppHandle,
    zip_path: &Path,
    tier: &str,
    source_url: Option<&str>,
) -> Result<ExtensionInfo, String> {
    if !zip_path.is_file() {
        return Err(format!("ZIP ファイルが見つかりません: {:?}", zip_path));
    }

    let user_root = resolve_user_extensions_root(app)?;
    let staging_dir = create_staging_dir(&user_root, "zip")?;
    let _guard = TempDirGuard(staging_dir.clone());

    safe_extract_zip(zip_path, &staging_dir)?;
    let ext_root = find_extension_root(&staging_dir)?;
    let (mut info, paths) = validate_extension_dir(&ext_root)?;

    if is_bundled_extension(app, &info.id) {
        return Err(format!(
            "同梱拡張機能 '{}' は上書きできません",
            info.id
        ));
    }

    let target_dir = user_root.join(&info.id);
    let temp_install_dir = create_staging_dir(&user_root, "install")?;
    let _install_guard = TempDirGuard(temp_install_dir.clone());

    copy_dir_recursive(&ext_root, &temp_install_dir)?;

    let normalized_tier = normalize_tier(Some(tier));
    let meta = ExtensionMeta {
        tier: normalized_tier.clone(),
        source_url: source_url.map(|s| s.to_string()),
        installed_at: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .ok()
            .map(|d| d.as_secs()),
    };
    let meta_json = serde_json::to_string_pretty(&meta)
        .map_err(|e| format!("メタデータのシリアライズに失敗しました: {}", e))?;
    fs::write(temp_install_dir.join(EXTENSION_META_FILE), meta_json)
        .map_err(|e| format!("メタデータの保存に失敗しました: {}", e))?;

    if target_dir.exists() {
        fs::remove_dir_all(&target_dir)
            .map_err(|e| format!("既存拡張機能の置き換えに失敗しました: {}", e))?;
    }

    if fs::rename(&temp_install_dir, &target_dir).is_err() {
        copy_dir_recursive(&temp_install_dir, &target_dir)?;
    }

    info.paths = Some(paths);
    info.tier = Some(normalized_tier);
    info.source = Some("user".to_string());
    Ok(info)
}

fn resolve_github_zip_candidates(raw_url: &str) -> Result<Vec<String>, String> {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return Err("URL を入力してください".to_string());
    }
    if !trimmed.starts_with("https://") {
        return Err("安全のため https:// で始まる URL のみ対応しています".to_string());
    }

    let without_fragment = trimmed.split('#').next().unwrap_or(trimmed);
    let without_query = without_fragment.split('?').next().unwrap_or(without_fragment);

    if let Some(rest) = without_query.strip_prefix("https://github.com/") {
        let lower = without_query.to_ascii_lowercase();
        if lower.ends_with(".zip") {
            return Ok(vec![trimmed.to_string()]);
        }

        let path = rest.trim_end_matches('/');
        let parts: Vec<&str> = path.split('/').filter(|s| !s.is_empty()).collect();
        if parts.len() == 2 {
            let owner = parts[0];
            let repo = parts[1].strip_suffix(".git").unwrap_or(parts[1]);
            if !owner.is_empty() && !repo.is_empty() {
                return Ok(vec![
                    format!(
                        "https://github.com/{}/{}/archive/refs/heads/main.zip",
                        owner, repo
                    ),
                    format!(
                        "https://github.com/{}/{}/archive/refs/heads/master.zip",
                        owner, repo
                    ),
                ]);
            }
        } else if parts.len() >= 4 && parts[2] == "tree" {
            let owner = parts[0];
            let repo = parts[1].strip_suffix(".git").unwrap_or(parts[1]);
            let branch = parts[3..].join("/");
            return Ok(vec![format!(
                "https://github.com/{}/{}/archive/refs/heads/{}.zip",
                owner, repo, branch
            )]);
        } else if parts.len() >= 5 && parts[2] == "releases" && parts[3] == "tag" {
            let owner = parts[0];
            let repo = parts[1].strip_suffix(".git").unwrap_or(parts[1]);
            let tag = parts[4..].join("/");
            return Ok(vec![format!(
                "https://github.com/{}/{}/archive/refs/tags/{}.zip",
                owner, repo, tag
            )]);
        }
    }

    Ok(vec![trimmed.to_string()])
}

#[tauri::command]
pub async fn fetch_extension_registry(
    app: AppHandle,
    registry_url: Option<String>,
) -> Result<ExtensionRegistryResult, String> {
    let url = registry_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(DEFAULT_REGISTRY_URL)
        .to_string();

    let remote_result = async {
        if !url.starts_with("https://") {
            return Err("レジストリ URL は https:// である必要があります".to_string());
        }
        let client = reqwest::Client::builder()
            .user_agent("NoirCraft/0.1.0")
            .timeout(Duration::from_secs(REGISTRY_TIMEOUT_SECS))
            .build()
            .map_err(|e| format!("HTTP クライアントの初期化に失敗しました: {}", e))?;

        let response = client
            .get(&url)
            .send()
            .await
            .map_err(|e| format!("リモートレジストリの取得に失敗しました: {}", e))?;

        if !response.status().is_success() {
            return Err(format!(
                "リモートレジストリがエラーを返しました (HTTP {})",
                response.status().as_u16()
            ));
        }

        let body = response
            .text()
            .await
            .map_err(|e| format!("レスポンスの読み込みに失敗しました: {}", e))?;

        let entries: Vec<RegistryExtensionEntry> = serde_json::from_str(&body)
            .map_err(|e| format!("registry.json の形式が不正です: {}", e))?;
        Ok::<Vec<RegistryExtensionEntry>, String>(entries)
    }
    .await;

    match remote_result {
        Ok(entries) => Ok(ExtensionRegistryResult {
            entries,
            source: "remote".to_string(),
            registry_url: url,
            fallback_reason: None,
        }),
        Err(reason) => {
            let bundled = load_bundled_registry(&app)?;
            Ok(ExtensionRegistryResult {
                entries: bundled,
                source: "bundled".to_string(),
                registry_url: url,
                fallback_reason: Some(reason),
            })
        }
    }
}

#[tauri::command]
pub async fn install_extension_from_zip(
    app: AppHandle,
    zip_path: String,
) -> Result<ExtensionInfo, String> {
    let trimmed = zip_path.trim().to_string();
    if trimmed.is_empty() {
        return Err("ZIP ファイルパスが空です".to_string());
    }
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        install_from_zip_path_sync(&handle, Path::new(&trimmed), "community", None)
    })
    .await
    .map_err(|e| format!("拡張機能のインストール処理が中断されました: {}", e))?
}

#[tauri::command]
pub async fn install_extension_from_url(
    app: AppHandle,
    url: String,
    tier: Option<String>,
) -> Result<ExtensionInfo, String> {
    let candidates = resolve_github_zip_candidates(&url)?;
    let resolved_tier = normalize_tier(tier.as_deref());

    let client = reqwest::Client::builder()
        .user_agent("NoirCraft/0.1.0")
        .timeout(Duration::from_secs(DOWNLOAD_TIMEOUT_SECS))
        .build()
        .map_err(|e| format!("HTTP クライアントの初期化に失敗しました: {}", e))?;

    let mut downloaded_response = None;
    let mut used_url = String::new();
    let mut last_err = String::new();

    for candidate in &candidates {
        match client.get(candidate).send().await {
            Ok(resp) if resp.status().is_success() => {
                downloaded_response = Some(resp);
                used_url = candidate.clone();
                break;
            }
            Ok(resp) => {
                last_err = format!("HTTP {} ({})", resp.status().as_u16(), candidate);
            }
            Err(e) => {
                last_err = format!("ダウンロード失敗 ({}): {}", candidate, e);
            }
        }
    }

    let mut response = downloaded_response.ok_or_else(|| {
        if last_err.is_empty() {
            "拡張機能 ZIP を取得できませんでした".to_string()
        } else {
            last_err
        }
    })?;

    if let Some(len) = response.content_length() {
        if len > MAX_ZIP_BYTES {
            return Err("ダウンロードする ZIP サイズが上限 (64MB) を超えています".to_string());
        }
    }

    let user_root = resolve_user_extensions_root(&app)?;
    let dl_staging = create_staging_dir(&user_root, "dl")?;
    let _dl_guard = TempDirGuard(dl_staging.clone());
    let zip_path = dl_staging.join("extension.zip");

    let mut out_file = File::create(&zip_path)
        .map_err(|e| format!("一時 ZIP ファイルの作成に失敗しました: {}", e))?;
    let mut total_bytes: u64 = 0;

    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| format!("ダウンロード中にエラーが発生しました: {}", e))?
    {
        total_bytes = total_bytes.saturating_add(chunk.len() as u64);
        if total_bytes > MAX_ZIP_BYTES {
            return Err("ダウンロードする ZIP サイズが上限 (64MB) を超えています".to_string());
        }
        out_file
            .write_all(&chunk)
            .map_err(|e| format!("一時 ZIP ファイルの書き込みに失敗しました: {}", e))?;
    }
    out_file
        .flush()
        .map_err(|e| format!("一時 ZIP ファイルの保存に失敗しました: {}", e))?;
    drop(out_file);

    let handle = app.clone();
    let source_url = used_url;
    tauri::async_runtime::spawn_blocking(move || {
        install_from_zip_path_sync(&handle, &zip_path, &resolved_tier, Some(&source_url))
    })
    .await
    .map_err(|e| format!("拡張機能のインストール処理が中断されました: {}", e))?
}

#[tauri::command]
pub fn uninstall_extension(app: AppHandle, extension_id: String) -> Result<(), String> {
    let trimmed = extension_id.trim();
    validate_extension_id(trimmed)?;

    if is_bundled_extension(&app, trimmed) {
        return Err(format!(
            "同梱拡張機能 '{}' はアンインストールできません",
            trimmed
        ));
    }

    let user_root = resolve_user_extensions_root(&app)?;
    let target_dir = user_root.join(trimmed);
    if !target_dir.exists() {
        return Err(format!("拡張機能 '{}' はインストールされていません", trimmed));
    }

    fs::remove_dir_all(&target_dir)
        .map_err(|e| format!("拡張機能 '{}' の削除に失敗しました: {}", trimmed, e))?;
    Ok(())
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

    let ext_root = resolve_extension_dir(&app, &extension_id)?;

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
