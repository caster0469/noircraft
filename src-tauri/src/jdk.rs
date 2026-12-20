use serde::Serialize;
use std::fs::File;
use std::io::BufReader;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::AsyncWriteExt;

static INSTALLING_JDK: AtomicBool = AtomicBool::new(false);

struct InstallGuard;

impl Drop for InstallGuard {
    fn drop(&mut self) {
        INSTALLING_JDK.store(false, Ordering::SeqCst);
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JdkInfo {
    pub found: bool,
    pub version: Option<String>,
    pub path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JdkInstallProgressEvent {
    pub stage: String,
    pub downloaded: u64,
    pub total: Option<u64>,
    pub percent: Option<u8>,
    pub message: String,
}

fn java_executable_name() -> &'static str {
    if cfg!(windows) {
        "java.exe"
    } else {
        "java"
    }
}

fn managed_jdk_root(app: &AppHandle, required_major: u32) -> Result<PathBuf, String> {
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;
    Ok(app_data.join("jdks").join(required_major.to_string()))
}

fn resolve_jdk_home_in_dir(dir: &Path) -> Option<PathBuf> {
    let exe = java_executable_name();
    if dir.join("bin").join(exe).is_file() {
        return Some(dir.to_path_buf());
    }
    let mac_home = dir.join("Contents").join("Home");
    if mac_home.join("bin").join(exe).is_file() {
        return Some(mac_home);
    }

    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let sub = entry.path();
            if !sub.is_dir() {
                continue;
            }
            if sub.join("bin").join(exe).is_file() {
                return Some(sub);
            }
            let sub_mac_home = sub.join("Contents").join("Home");
            if sub_mac_home.join("bin").join(exe).is_file() {
                return Some(sub_mac_home);
            }
        }
    }

    None
}

fn probe_java_home(home: &Path) -> Option<(u32, String, String)> {
    let java_bin = home.join("bin").join(java_executable_name());
    if !java_bin.is_file() {
        return None;
    }

    let output = Command::new(&java_bin).arg("-version").output().ok()?;
    let combined = format!(
        "{}\n{}",
        String::from_utf8_lossy(&output.stderr),
        String::from_utf8_lossy(&output.stdout)
    );

    let version_str = extract_version_string(&combined)?;
    let major = parse_major_version(&version_str)?;
    Some((major, version_str, home.to_string_lossy().to_string()))
}

fn extract_version_string(output: &str) -> Option<String> {
    for line in output.lines() {
        if let Some(start) = line.find('"') {
            if let Some(end) = line[start + 1..].find('"') {
                return Some(line[start + 1..start + 1 + end].to_string());
            }
        }
    }
    None
}

fn parse_major_version(version: &str) -> Option<u32> {
    let mut parts = version.split(|c: char| !c.is_ascii_digit());
    let first: u32 = parts.next()?.parse().ok()?;
    if first == 1 {
        parts.next().and_then(|s| s.parse().ok())
    } else {
        Some(first)
    }
}

fn collect_candidate_homes() -> Vec<PathBuf> {
    let mut candidates = Vec::new();

    if let Ok(java_home) = std::env::var("JAVA_HOME") {
        if !java_home.trim().is_empty() {
            candidates.push(PathBuf::from(java_home));
        }
    }

    if let Ok(path_var) = std::env::var("PATH") {
        for dir in std::env::split_paths(&path_var) {
            let java_bin = dir.join(java_executable_name());
            if java_bin.is_file() {
                if let Ok(resolved) = std::fs::canonicalize(&java_bin) {
                    if let Some(home) = resolved.parent().and_then(|p| p.parent()) {
                        candidates.push(home.to_path_buf());
                    }
                }
                if let Some(home) = dir.parent() {
                    candidates.push(home.to_path_buf());
                }
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(entries) = std::fs::read_dir("/usr/lib/jvm") {
            for entry in entries.flatten() {
                if entry.path().is_dir() {
                    candidates.push(entry.path());
                }
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(entries) = std::fs::read_dir("/Library/Java/JavaVirtualMachines") {
            for entry in entries.flatten() {
                let home = entry.path().join("Contents/Home");
                if home.is_dir() {
                    candidates.push(home);
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        for root in [
            r"C:\Program Files\Java",
            r"C:\Program Files\Eclipse Adoptium",
            r"C:\Program Files\Microsoft",
            r"C:\Program Files\Zulu",
        ] {
            if let Ok(entries) = std::fs::read_dir(root) {
                for entry in entries.flatten() {
                    if entry.path().is_dir() {
                        candidates.push(entry.path());
                    }
                }
            }
        }
    }

    if let Ok(home_dir) = std::env::var("HOME") {
        let jdks = PathBuf::from(&home_dir).join(".jdks");
        if let Ok(entries) = std::fs::read_dir(jdks) {
            for entry in entries.flatten() {
                if entry.path().is_dir() {
                    candidates.push(entry.path());
                }
            }
        }
        let sdkman = PathBuf::from(&home_dir).join(".sdkman/candidates/java");
        if let Ok(entries) = std::fs::read_dir(sdkman) {
            for entry in entries.flatten() {
                if entry.path().is_dir() {
                    candidates.push(entry.path());
                }
            }
        }
    }

    candidates
}

#[tauri::command]
pub fn detect_jdk(app: AppHandle, required_major: u32) -> Result<JdkInfo, String> {
    if let Ok(managed_dir) = managed_jdk_root(&app, required_major) {
        if managed_dir.is_dir() {
            if let Some(home) = resolve_jdk_home_in_dir(&managed_dir) {
                let canonical = std::fs::canonicalize(&home).unwrap_or(home);
                if let Some((major, version, path)) = probe_java_home(&canonical) {
                    if major == required_major {
                        return Ok(JdkInfo {
                            found: true,
                            version: Some(version),
                            path: Some(path),
                        });
                    }
                }
            }
        }
    }

    let mut seen = std::collections::HashSet::new();

    for home in collect_candidate_homes() {
        let canonical = std::fs::canonicalize(&home).unwrap_or(home);
        if !seen.insert(canonical.clone()) {
            continue;
        }
        if let Some((major, version, path)) = probe_java_home(&canonical) {
            if major == required_major {
                return Ok(JdkInfo {
                    found: true,
                    version: Some(version),
                    path: Some(path),
                });
            }
        }
    }

    Ok(JdkInfo {
        found: false,
        version: None,
        path: None,
    })
}

fn adoptium_os_arch() -> Result<(&'static str, &'static str, bool), String> {
    let (os, is_zip) = match std::env::consts::OS {
        "windows" => ("windows", true),
        "linux" => ("linux", false),
        "macos" => ("mac", false),
        other => return Err(format!("Unsupported OS for JDK install: {}", other)),
    };

    let arch = match std::env::consts::ARCH {
        "x86_64" => "x64",
        "aarch64" => "aarch64",
        other => return Err(format!("Unsupported architecture for JDK install: {}", other)),
    };

    Ok((os, arch, is_zip))
}

fn emit_progress(
    app: &AppHandle,
    stage: &str,
    downloaded: u64,
    total: Option<u64>,
    percent: Option<u8>,
    message: impl Into<String>,
) {
    let _ = app.emit(
        "jdk-install-progress",
        JdkInstallProgressEvent {
            stage: stage.to_string(),
            downloaded,
            total,
            percent,
            message: message.into(),
        },
    );
}

fn extract_archive(archive_path: &Path, dest_dir: &Path, is_zip: bool) -> Result<(), String> {
    let file = File::open(archive_path)
        .map_err(|e| format!("Failed to open downloaded JDK archive: {}", e))?;
    let reader = BufReader::new(file);

    if is_zip {
        let mut archive = zip::ZipArchive::new(reader)
            .map_err(|e| format!("Failed to read JDK zip archive: {}", e))?;
        archive
            .extract(dest_dir)
            .map_err(|e| format!("Failed to extract JDK zip archive: {}", e))?;
    } else {
        let gz = flate2::read::GzDecoder::new(reader);
        let mut archive = tar::Archive::new(gz);
        archive
            .unpack(dest_dir)
            .map_err(|e| format!("Failed to extract JDK tar.gz archive: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn install_jdk(app: AppHandle, required_major: u8) -> Result<JdkInfo, String> {
    if INSTALLING_JDK
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("JDK installation is already in progress".to_string());
    }
    let _guard = InstallGuard;

    let (os, arch, is_zip) = adoptium_os_arch()?;
    let url = format!(
        "https://api.adoptium.net/v3/binary/latest/{}/ga/{}/{}/jdk/hotspot/normal/eclipse",
        required_major, os, arch
    );

    let target_dir = managed_jdk_root(&app, required_major as u32)?;
    let jdks_root = target_dir
        .parent()
        .ok_or_else(|| "Invalid JDK target directory".to_string())?
        .to_path_buf();
    tokio::fs::create_dir_all(&jdks_root)
        .await
        .map_err(|e| format!("Failed to create jdks directory: {}", e))?;

    let ext = if is_zip { "zip" } else { "tar.gz" };
    let archive_path = jdks_root.join(format!("temurin-{}.tmp.{}", required_major, ext));
    let staging_dir = jdks_root.join(format!("{}.staging", required_major));

    if staging_dir.exists() {
        let _ = tokio::fs::remove_dir_all(&staging_dir).await;
    }
    if archive_path.exists() {
        let _ = tokio::fs::remove_file(&archive_path).await;
    }

    emit_progress(
        &app,
        "downloading",
        0,
        None,
        Some(0),
        format!("Downloading Temurin JDK {} ({}/{})...", required_major, os, arch),
    );

    let client = reqwest::Client::builder()
        .user_agent("NoirCraft/0.1.0")
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {}", e))?;

    let mut response = match client.get(&url).send().await {
        Ok(resp) => resp,
        Err(e) => {
            let msg = format!("Failed to download JDK from Adoptium: {}", e);
            emit_progress(&app, "error", 0, None, None, &msg);
            return Err(msg);
        }
    };

    if !response.status().is_success() {
        let msg = format!("Adoptium API returned HTTP {}", response.status());
        emit_progress(&app, "error", 0, None, None, &msg);
        return Err(msg);
    }

    let total = response.content_length();
    let mut file = tokio::fs::File::create(&archive_path)
        .await
        .map_err(|e| format!("Failed to create temporary archive file: {}", e))?;

    let mut downloaded: u64 = 0;
    let mut last_emitted: u64 = 0;

    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| format!("Error reading JDK download stream: {}", e))?
    {
        file.write_all(&chunk)
            .await
            .map_err(|e| format!("Failed to write JDK archive chunk: {}", e))?;
        downloaded += chunk.len() as u64;

        if downloaded.saturating_sub(last_emitted) >= 262_144 || total == Some(downloaded) {
            last_emitted = downloaded;
            let percent = total
                .filter(|&t| t > 0)
                .map(|t| ((downloaded.saturating_mul(100)) / t).min(100) as u8);
            emit_progress(
                &app,
                "downloading",
                downloaded,
                total,
                percent,
                match percent {
                    Some(p) => format!("Downloading Temurin JDK {} ({}%)", required_major, p),
                    None => format!(
                        "Downloading Temurin JDK {} ({:.1} MB)",
                        required_major,
                        downloaded as f64 / (1024.0 * 1024.0)
                    ),
                },
            );
        }
    }

    file.flush()
        .await
        .map_err(|e| format!("Failed to flush JDK archive: {}", e))?;
    drop(file);

    emit_progress(
        &app,
        "extracting",
        downloaded,
        total,
        Some(100),
        format!("Extracting Temurin JDK {}...", required_major),
    );

    tokio::fs::create_dir_all(&staging_dir)
        .await
        .map_err(|e| format!("Failed to create staging directory: {}", e))?;

    let archive_clone = archive_path.clone();
    let staging_clone = staging_dir.clone();
    let extract_res =
        tokio::task::spawn_blocking(move || extract_archive(&archive_clone, &staging_clone, is_zip))
            .await
            .map_err(|e| format!("JDK extraction task panicked: {}", e))?;

    let _ = tokio::fs::remove_file(&archive_path).await;

    if let Err(err) = extract_res {
        let _ = tokio::fs::remove_dir_all(&staging_dir).await;
        emit_progress(&app, "error", downloaded, total, None, &err);
        return Err(err);
    }

    if target_dir.exists() {
        tokio::fs::remove_dir_all(&target_dir)
            .await
            .map_err(|e| format!("Failed to replace existing JDK directory: {}", e))?;
    }
    tokio::fs::rename(&staging_dir, &target_dir)
        .await
        .map_err(|e| format!("Failed to finalize JDK directory: {}", e))?;

    let home = resolve_jdk_home_in_dir(&target_dir).ok_or_else(|| {
        let msg = format!(
            "JDK {} extracted, but java executable was not found in {}",
            required_major,
            target_dir.display()
        );
        emit_progress(&app, "error", downloaded, total, None, &msg);
        msg
    })?;

    let canonical = std::fs::canonicalize(&home).unwrap_or(home);
    let (major, version, path) = probe_java_home(&canonical).ok_or_else(|| {
        let msg = "Extracted JDK failed verification (`java -version`)".to_string();
        emit_progress(&app, "error", downloaded, total, None, &msg);
        msg
    })?;

    if major != required_major as u32 {
        let msg = format!(
            "Installed JDK major version {} does not match required {}",
            major, required_major
        );
        emit_progress(&app, "error", downloaded, total, None, &msg);
        return Err(msg);
    }

    emit_progress(
        &app,
        "done",
        downloaded,
        total,
        Some(100),
        format!("Temurin JDK {} ({}) installed", required_major, version),
    );

    Ok(JdkInfo {
        found: true,
        version: Some(version),
        path: Some(path),
    })
}
