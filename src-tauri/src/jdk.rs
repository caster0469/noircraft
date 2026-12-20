use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JdkInfo {
    pub found: bool,
    pub version: Option<String>,
    pub path: Option<String>,
}

fn java_executable_name() -> &'static str {
    if cfg!(windows) {
        "java.exe"
    } else {
        "java"
    }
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
pub fn detect_jdk(required_major: u32) -> Result<JdkInfo, String> {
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
