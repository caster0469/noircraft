use serde::Serialize;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};
use std::sync::{Condvar, LazyLock, Mutex};
use std::time::{Duration, Instant};

const DEFAULT_GIT_TIMEOUT: Duration = Duration::from_secs(30);
const NETWORK_GIT_TIMEOUT: Duration = Duration::from_secs(60);
const CLONE_GIT_TIMEOUT: Duration = Duration::from_secs(180);
const MAX_CONCURRENT_GIT: usize = 3;
const MAX_DIFF_BYTES: u64 = 1024 * 1024; // 1 MiB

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

struct GitSemaphore {
    active: Mutex<usize>,
    notify: Condvar,
    max: usize,
}

impl GitSemaphore {
    const fn new(max: usize) -> Self {
        Self {
            active: Mutex::new(0),
            notify: Condvar::new(),
            max,
        }
    }

    fn acquire(&self) -> GitPermit<'_> {
        let mut active = self
            .active
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        while *active >= self.max {
            active = self
                .notify
                .wait(active)
                .unwrap_or_else(|poisoned| poisoned.into_inner());
        }
        *active += 1;
        GitPermit(self)
    }
}

struct GitPermit<'a>(&'a GitSemaphore);

impl Drop for GitPermit<'_> {
    fn drop(&mut self) {
        let mut active = self
            .0
            .active
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *active = active.saturating_sub(1);
        self.0.notify.notify_one();
    }
}

static GIT_SEMAPHORE: LazyLock<GitSemaphore> =
    LazyLock::new(|| GitSemaphore::new(MAX_CONCURRENT_GIT));

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum GitRepoState {
    Ready,
    NoWorkspace,
    GitNotInstalled,
    NotARepository,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitChange {
    pub path: String,
    pub full_path: String,
    pub staged: bool,
    pub status: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatus {
    pub state: GitRepoState,
    pub branch: Option<String>,
    pub remote_url: Option<String>,
    pub ahead: u32,
    pub behind: u32,
    pub changes: Vec<GitChange>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitBranch {
    pub name: String,
    pub current: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFileDiff {
    pub path: String,
    pub staged: bool,
    pub before: String,
    pub after: String,
    pub is_binary: bool,
    pub status: String,
}

pub(crate) fn configure_command(command: &mut Command) {
    command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GCM_INTERACTIVE", "never");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
}

fn base64_encode(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = chunk.get(1).copied().unwrap_or(0) as u32;
        let b2 = chunk.get(2).copied().unwrap_or(0) as u32;
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 0x3f) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(triple & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn basic_auth_token(secret: &str) -> String {
    base64_encode(format!("x-access-token:{secret}").as_bytes())
}

fn apply_github_extraheader(command: &mut Command, secret: &str) {
    let count = std::env::var("GIT_CONFIG_COUNT")
        .ok()
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(0);
    command.env("GIT_CONFIG_COUNT", (count + 1).to_string());
    command.env(
        format!("GIT_CONFIG_KEY_{count}"),
        "http.https://github.com/.extraheader",
    );
    command.env(
        format!("GIT_CONFIG_VALUE_{count}"),
        format!("Authorization: Basic {}", basic_auth_token(secret)),
    );
}

pub(crate) fn sanitize_output(text: &str, token: Option<&str>) -> String {
    let trimmed = text.trim();
    match token {
        Some(secret) if !secret.is_empty() => {
            let encoded = basic_auth_token(secret);
            trimmed.replace(secret, "***").replace(&encoded, "***")
        }
        _ => trimmed.to_string(),
    }
}

pub(crate) fn wait_with_timeout(
    mut child: std::process::Child,
    timeout: Duration,
    label: &str,
) -> Result<Output, String> {
    let stdout_pipe = child.stdout.take();
    let stderr_pipe = child.stderr.take();

    let stdout_handle = std::thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut pipe) = stdout_pipe {
            let _ = pipe.read_to_end(&mut buf);
        }
        buf
    });
    let stderr_handle = std::thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut pipe) = stderr_pipe {
            let _ = pipe.read_to_end(&mut buf);
        }
        buf
    });

    let deadline = Instant::now() + timeout;
    let mut poll_ms = 5u64;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {
                let now = Instant::now();
                if now >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    drop(stdout_handle);
                    drop(stderr_handle);
                    return Err(format!("{label} timed out after {}s", timeout.as_secs()));
                }
                let sleep_for = deadline
                    .saturating_duration_since(now)
                    .min(Duration::from_millis(poll_ms));
                std::thread::sleep(sleep_for);
                poll_ms = (poll_ms * 2).min(25);
            }
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(error.to_string());
            }
        }
    };

    let stdout = stdout_handle.join().unwrap_or_default();
    let stderr = stderr_handle.join().unwrap_or_default();

    Ok(Output {
        status,
        stdout,
        stderr,
    })
}

fn command_label(args: &[&str]) -> &'static str {
    for arg in args {
        match *arg {
            "status" => return "git status",
            "for-each-ref" => return "git branches",
            "checkout" => return "git checkout",
            "add" => return "git stage",
            "reset" | "rm" => return "git unstage",
            "commit" => return "git commit",
            "push" => return "git push",
            "pull" => return "git pull",
            "fetch" => return "git fetch",
            "clone" => return "git clone",
            "remote" => return "git remote",
            "show" => return "git show",
            "init" => return "git init",
            _ => {}
        }
    }
    "git command"
}

enum RawGitError {
    NotInstalled,
    Failed(String),
}

fn run_git_raw(
    cwd: &Path,
    args: &[&str],
    token: Option<&str>,
    timeout: Duration,
) -> Result<Output, RawGitError> {
    let _permit = GIT_SEMAPHORE.acquire();

    let mut command = Command::new("git");
    command.current_dir(cwd);
    let secret = token.filter(|value| !value.is_empty());
    if let Some(s) = secret {
        command.args(["-c", "credential.helper="]);
        apply_github_extraheader(&mut command, s);
    }
    command.args(args);
    configure_command(&mut command);

    let child = command.spawn().map_err(|error| {
        if error.kind() == std::io::ErrorKind::NotFound {
            RawGitError::NotInstalled
        } else {
            RawGitError::Failed(error.to_string())
        }
    })?;

    wait_with_timeout(child, timeout, command_label(args)).map_err(RawGitError::Failed)
}

fn run_git(cwd: &Path, args: &[&str], token: Option<&str>) -> Result<Output, String> {
    run_git_raw(cwd, args, token, DEFAULT_GIT_TIMEOUT).map_err(|e| match e {
        RawGitError::NotInstalled => "Git is not installed or not found on PATH".to_string(),
        RawGitError::Failed(msg) => msg,
    })
}

fn run_git_checked_with_timeout(
    cwd: &Path,
    args: &[&str],
    token: Option<&str>,
    timeout: Duration,
) -> Result<Output, String> {
    let output = run_git_raw(cwd, args, token, timeout).map_err(|e| match e {
        RawGitError::NotInstalled => "Git is not installed or not found on PATH".to_string(),
        RawGitError::Failed(msg) => msg,
    })?;
    if output.status.success() {
        return Ok(output);
    }
    let stderr = sanitize_output(&String::from_utf8_lossy(&output.stderr), token);
    let stdout = sanitize_output(&String::from_utf8_lossy(&output.stdout), token);
    if !stderr.is_empty() {
        Err(stderr)
    } else if !stdout.is_empty() {
        Err(stdout)
    } else {
        Err(format!("git exited with status {}", output.status))
    }
}

fn run_git_checked(cwd: &Path, args: &[&str], token: Option<&str>) -> Result<Output, String> {
    run_git_checked_with_timeout(cwd, args, token, DEFAULT_GIT_TIMEOUT)
}

pub(crate) enum RepoLookup {
    Ready(PathBuf),
    NoWorkspace,
    GitNotInstalled,
    NotARepository,
}

pub(crate) fn lookup_repo_toplevel(project_dir: Option<&Path>) -> Result<RepoLookup, String> {
    let Some(root) = project_dir else {
        return Ok(RepoLookup::NoWorkspace);
    };
    if !root.exists() {
        return Ok(RepoLookup::NoWorkspace);
    }
    match run_git_raw(root, &["rev-parse", "--show-toplevel"], None, DEFAULT_GIT_TIMEOUT) {
        Ok(output) => {
            if !output.status.success() {
                return Ok(RepoLookup::NotARepository);
            }
            let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if path.is_empty() {
                Ok(RepoLookup::NotARepository)
            } else {
                Ok(RepoLookup::Ready(PathBuf::from(path)))
            }
        }
        Err(RawGitError::NotInstalled) => Ok(RepoLookup::GitNotInstalled),
        Err(RawGitError::Failed(msg)) => Err(msg),
    }
}

fn repo_toplevel(project_dir: &str) -> Result<PathBuf, String> {
    let trimmed = project_dir.trim();
    if trimmed.is_empty() {
        return Err("No project is open".to_string());
    }
    match lookup_repo_toplevel(Some(Path::new(trimmed)))? {
        RepoLookup::Ready(path) => Ok(path),
        RepoLookup::NoWorkspace => Err("No project is open".to_string()),
        RepoLookup::GitNotInstalled => Err("Git is not installed or not found on PATH".to_string()),
        RepoLookup::NotARepository => Err("Not a Git repository".to_string()),
    }
}

fn current_branch(toplevel: &Path) -> Option<String> {
    if let Ok(output) = run_git(toplevel, &["symbolic-ref", "--short", "HEAD"], None) {
        if output.status.success() {
            let name = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !name.is_empty() {
                return Some(name);
            }
        }
    }
    if let Ok(output) = run_git(toplevel, &["rev-parse", "--short", "HEAD"], None) {
        if output.status.success() {
            let sha = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !sha.is_empty() {
                return Some(sha);
            }
        }
    }
    None
}

fn ahead_behind(toplevel: &Path) -> (u32, u32) {
    let output = match run_git(
        toplevel,
        &["rev-list", "--left-right", "--count", "HEAD...@{u}"],
        None,
    ) {
        Ok(out) if out.status.success() => out,
        _ => return (0, 0),
    };
    let text = String::from_utf8_lossy(&output.stdout);
    let mut parts = text.split_whitespace();
    let ahead = parts.next().and_then(|v| v.parse::<u32>().ok()).unwrap_or(0);
    let behind = parts.next().and_then(|v| v.parse::<u32>().ok()).unwrap_or(0);
    (ahead, behind)
}

fn remote_url_for_toplevel(toplevel: &Path) -> Option<String> {
    let output = run_git(toplevel, &["remote", "get-url", "origin"], None).ok()?;
    if !output.status.success() {
        return None;
    }
    let url = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if url.is_empty() {
        None
    } else {
        Some(url)
    }
}

pub(crate) fn origin_remote_url(project_dir: Option<&Path>) -> Result<Option<String>, RepoLookupError> {
    let toplevel = match lookup_repo_toplevel(project_dir) {
        Ok(RepoLookup::Ready(p)) => p,
        Ok(RepoLookup::NoWorkspace) => return Err(RepoLookupError::NoWorkspace),
        Ok(RepoLookup::GitNotInstalled) => return Err(RepoLookupError::GitNotInstalled),
        Ok(RepoLookup::NotARepository) => return Err(RepoLookupError::NotARepository),
        Err(msg) => return Err(RepoLookupError::Failed(msg)),
    };
    Ok(remote_url_for_toplevel(&toplevel))
}

pub(crate) enum RepoLookupError {
    NoWorkspace,
    GitNotInstalled,
    NotARepository,
    Failed(String),
}

pub(crate) fn current_branch_name(project_dir: &Path) -> Result<Option<String>, String> {
    let toplevel = match lookup_repo_toplevel(Some(project_dir))? {
        RepoLookup::Ready(p) => p,
        RepoLookup::NoWorkspace => return Err("No project is open".to_string()),
        RepoLookup::GitNotInstalled => return Err("Git is not installed or not found on PATH".to_string()),
        RepoLookup::NotARepository => return Err("Not a Git repository".to_string()),
    };
    let output = run_git(&toplevel, &["symbolic-ref", "--short", "HEAD"], None)?;
    if !output.status.success() {
        return Ok(None);
    }
    let name = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if name.is_empty() {
        Ok(None)
    } else {
        Ok(Some(name))
    }
}

fn status_label(code: char) -> String {
    match code {
        'M' => "modified",
        'A' => "added",
        'D' => "deleted",
        'R' => "renamed",
        'C' => "copied",
        'U' => "unmerged",
        '?' => "untracked",
        _ => "modified",
    }
    .to_string()
}

fn validate_ref_or_path(value: &str, label: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || trimmed.starts_with('-')
        || trimmed.chars().any(|ch| ch.is_control())
    {
        return Err(format!("Invalid {label}"));
    }
    Ok(trimmed.to_string())
}

fn validate_branch_ref(branch: &str) -> Result<String, String> {
    let trimmed = validate_ref_or_path(branch, "branch name")?;
    if trimmed.contains("..") || trimmed.chars().any(|ch| ch.is_whitespace()) {
        return Err("Invalid branch name".to_string());
    }
    Ok(trimmed)
}

fn is_binary_bytes(bytes: &[u8]) -> bool {
    let check_len = bytes.len().min(8192);
    bytes[..check_len].contains(&0)
}

fn git_show_file(toplevel: &Path, spec: &str) -> Result<Vec<u8>, String> {
    let output = run_git(toplevel, &["-c", "core.quotepath=false", "show", spec], None)?;
    if output.status.success() {
        Ok(output.stdout)
    } else {
        Ok(Vec::new())
    }
}

fn read_worktree_file(toplevel: &Path, rel_path: &str) -> (Vec<u8>, bool) {
    let mut full = toplevel.to_path_buf();
    for part in rel_path.split('/').filter(|p| !p.is_empty() && *p != ".") {
        if part == ".." {
            return (Vec::new(), false);
        }
        full.push(part);
    }
    let meta = match std::fs::metadata(&full) {
        Ok(m) if m.is_file() => m,
        _ => return (Vec::new(), false),
    };
    if meta.len() > MAX_DIFF_BYTES {
        return (Vec::new(), true);
    }
    match std::fs::read(&full) {
        Ok(bytes) => {
            let binary = is_binary_bytes(&bytes);
            (bytes, binary)
        }
        Err(_) => (Vec::new(), false),
    }
}

pub(crate) fn push_branch(project_dir: &Path, branch: &str, token: Option<&str>) -> Result<(), String> {
    let toplevel = match lookup_repo_toplevel(Some(project_dir))? {
        RepoLookup::Ready(p) => p,
        RepoLookup::NoWorkspace => return Err("No project is open".to_string()),
        RepoLookup::GitNotInstalled => return Err("Git is not installed or not found on PATH".to_string()),
        RepoLookup::NotARepository => return Err("Not a Git repository".to_string()),
    };
    let branch = validate_branch_ref(branch)?;
    let refspec = format!("refs/heads/{branch}");
    run_git_checked_with_timeout(
        &toplevel,
        &["push", "-u", "origin", &refspec],
        token,
        NETWORK_GIT_TIMEOUT,
    )?;
    Ok(())
}

#[tauri::command]
pub async fn git_status(project_dir: Option<String>) -> Result<GitStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path_ref = project_dir.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(Path::new);
        let toplevel = match lookup_repo_toplevel(path_ref)? {
            RepoLookup::Ready(p) => p,
            RepoLookup::NoWorkspace => {
                return Ok(GitStatus {
                    state: GitRepoState::NoWorkspace,
                    branch: None,
                    remote_url: None,
                    ahead: 0,
                    behind: 0,
                    changes: Vec::new(),
                });
            }
            RepoLookup::GitNotInstalled => {
                return Ok(GitStatus {
                    state: GitRepoState::GitNotInstalled,
                    branch: None,
                    remote_url: None,
                    ahead: 0,
                    behind: 0,
                    changes: Vec::new(),
                });
            }
            RepoLookup::NotARepository => {
                return Ok(GitStatus {
                    state: GitRepoState::NotARepository,
                    branch: None,
                    remote_url: None,
                    ahead: 0,
                    behind: 0,
                    changes: Vec::new(),
                });
            }
        };

        let branch = current_branch(&toplevel);
        let remote_url = remote_url_for_toplevel(&toplevel);
        let (ahead, behind) = ahead_behind(&toplevel);

        let output = run_git_checked(
            &toplevel,
            &["-c", "core.quotepath=false", "status", "--porcelain=v1", "-z", "-uall"],
            None,
        )?;

        let mut changes = Vec::new();
        let records: Vec<&[u8]> = output.stdout.split(|byte| *byte == 0).collect();
        let mut index = 0;
        while index < records.len() {
            let record = records[index];
            index += 1;
            if record.len() < 4 {
                continue;
            }

            let x = record[0] as char;
            let y = record[1] as char;
            let rel_path = String::from_utf8_lossy(&record[3..]).into_owned();
            if x == 'R' || x == 'C' || y == 'R' || y == 'C' {
                index += 1;
            }

            let mut full_path_buf = toplevel.clone();
            for part in rel_path.split('/').filter(|part| !part.is_empty()) {
                full_path_buf.push(part);
            }
            let full_path = full_path_buf.to_string_lossy().into_owned();

            if x == '?' && y == '?' {
                changes.push(GitChange {
                    path: rel_path,
                    full_path,
                    staged: false,
                    status: status_label('?'),
                });
                continue;
            }

            if x != ' ' && x != '?' {
                changes.push(GitChange {
                    path: rel_path.clone(),
                    full_path: full_path.clone(),
                    staged: true,
                    status: status_label(x),
                });
            }
            if y != ' ' && y != '?' {
                changes.push(GitChange {
                    path: rel_path,
                    full_path,
                    staged: false,
                    status: status_label(y),
                });
            }
        }

        Ok(GitStatus {
            state: GitRepoState::Ready,
            branch,
            remote_url,
            ahead,
            behind,
            changes,
        })
    })
    .await
    .map_err(|e| format!("Failed to check git status: {e}"))?
}

#[tauri::command]
pub async fn git_branches(project_dir: String) -> Result<Vec<GitBranch>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let output = run_git_checked(
            &toplevel,
            &["for-each-ref", "--format=%(refname:short)\t%(HEAD)", "refs/heads"],
            None,
        )?;
        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut list = Vec::new();
        for line in stdout.lines() {
            if line.trim().is_empty() {
                continue;
            }
            let mut parts = line.splitn(2, '\t');
            let name = parts.next().unwrap_or("").trim().to_string();
            let marker = parts.next().unwrap_or("").trim();
            if !name.is_empty() {
                list.push(GitBranch {
                    name,
                    current: marker == "*",
                });
            }
        }
        Ok(list)
    })
    .await
    .map_err(|e| format!("Failed to list branches: {e}"))?
}

#[tauri::command]
pub async fn git_checkout(
    project_dir: String,
    branch: String,
    create: bool,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let branch = validate_branch_ref(&branch)?;
        if create {
            run_git_checked(&toplevel, &["checkout", "-b", &branch], None)?;
        } else {
            run_git_checked(&toplevel, &["checkout", &branch], None)?;
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Failed to checkout branch: {e}"))?
}

#[tauri::command]
pub async fn git_diff(
    project_dir: String,
    path: String,
    staged: bool,
) -> Result<GitFileDiff, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let rel_path = validate_ref_or_path(&path, "file path")?;

        let (before_bytes, after_bytes, worktree_too_large_or_bin, status) = if staged {
            let head_spec = format!("HEAD:{rel_path}");
            let index_spec = format!(":{rel_path}");
            let before = git_show_file(&toplevel, &head_spec)?;
            let after = git_show_file(&toplevel, &index_spec)?;
            let st = if before.is_empty() && !after.is_empty() {
                "added"
            } else if !before.is_empty() && after.is_empty() {
                "deleted"
            } else {
                "modified"
            };
            (before, after, false, st)
        } else {
            let tracked = run_git(&toplevel, &["ls-files", "--error-unmatch", "--", &rel_path], None)
                .map(|o| o.status.success())
                .unwrap_or(false);
            let (after, is_bin_or_large) = read_worktree_file(&toplevel, &rel_path);
            if !tracked {
                (Vec::new(), after, is_bin_or_large, "untracked")
            } else {
                let index_spec = format!(":{rel_path}");
                let mut before = git_show_file(&toplevel, &index_spec)?;
                if before.is_empty() {
                    let head_spec = format!("HEAD:{rel_path}");
                    before = git_show_file(&toplevel, &head_spec)?;
                }
                let st = if after.is_empty() && !before.is_empty() {
                    "deleted"
                } else {
                    "modified"
                };
                (before, after, is_bin_or_large, st)
            }
        };

        let is_binary = worktree_too_large_or_bin
            || is_binary_bytes(&before_bytes)
            || is_binary_bytes(&after_bytes)
            || (before_bytes.len() as u64) > MAX_DIFF_BYTES
            || (after_bytes.len() as u64) > MAX_DIFF_BYTES;

        let (before, after) = if is_binary {
            (String::new(), String::new())
        } else {
            (
                String::from_utf8_lossy(&before_bytes).into_owned(),
                String::from_utf8_lossy(&after_bytes).into_owned(),
            )
        };

        Ok(GitFileDiff {
            path: rel_path,
            staged,
            before,
            after,
            is_binary,
            status: status.to_string(),
        })
    })
    .await
    .map_err(|e| format!("Failed to compute diff: {e}"))?
}

#[tauri::command]
pub async fn git_stage(project_dir: String, path: Option<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        match path {
            Some(target) => {
                let target = validate_ref_or_path(&target, "file path")?;
                run_git_checked(&toplevel, &["add", "--", &target], None)?;
            }
            None => {
                run_git_checked(&toplevel, &["add", "-A"], None)?;
            }
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Failed to stage files: {e}"))?
}

#[tauri::command]
pub async fn git_unstage(project_dir: String, path: Option<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let has_head = run_git(&toplevel, &["rev-parse", "--verify", "HEAD"], None)
            .map(|output| output.status.success())
            .unwrap_or(false);

        if has_head {
            match path {
                Some(target) => {
                    let target = validate_ref_or_path(&target, "file path")?;
                    run_git_checked(&toplevel, &["reset", "HEAD", "--", &target], None)?;
                }
                None => {
                    run_git_checked(&toplevel, &["reset", "HEAD", "--", "."], None)?;
                }
            }
        } else {
            match path {
                Some(target) => {
                    let target = validate_ref_or_path(&target, "file path")?;
                    run_git_checked(&toplevel, &["rm", "--cached", "--", &target], None)?;
                }
                None => {
                    run_git_checked(&toplevel, &["rm", "--cached", "-r", "--", "."], None)?;
                }
            }
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Failed to unstage files: {e}"))?
}

#[tauri::command]
pub async fn git_commit(project_dir: String, message: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let trimmed = message.trim();
        if trimmed.is_empty() {
            return Err("Commit message is required".to_string());
        }
        run_git_checked(&toplevel, &["commit", "-m", trimmed], None)?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Failed to commit: {e}"))?
}

#[tauri::command]
pub async fn git_pull(project_dir: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let token = crate::github::resolve_token().map(|(t, _)| t);
        let output = run_git_checked_with_timeout(
            &toplevel,
            &["pull"],
            token.as_deref(),
            NETWORK_GIT_TIMEOUT,
        )?;
        let stdout = sanitize_output(&String::from_utf8_lossy(&output.stdout), token.as_deref());
        let stderr = sanitize_output(&String::from_utf8_lossy(&output.stderr), token.as_deref());
        Ok(if !stdout.is_empty() { stdout } else { stderr })
    })
    .await
    .map_err(|e| format!("Failed to pull: {e}"))?
}

#[tauri::command]
pub async fn git_push(project_dir: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let toplevel = repo_toplevel(&project_dir)?;
        let token = crate::github::resolve_token().map(|(t, _)| t);
        let has_upstream = run_git(&toplevel, &["rev-parse", "--abbrev-ref", "@{u}"], None)
            .map(|o| o.status.success())
            .unwrap_or(false);
        let args: &[&str] = if has_upstream {
            &["push"]
        } else {
            &["push", "-u", "origin", "HEAD"]
        };
        let output = run_git_checked_with_timeout(
            &toplevel,
            args,
            token.as_deref(),
            NETWORK_GIT_TIMEOUT,
        )?;
        let stdout = sanitize_output(&String::from_utf8_lossy(&output.stdout), token.as_deref());
        let stderr = sanitize_output(&String::from_utf8_lossy(&output.stderr), token.as_deref());
        Ok(if !stderr.is_empty() { stderr } else { stdout })
    })
    .await
    .map_err(|e| format!("Failed to push: {e}"))?
}

#[tauri::command]
pub async fn git_init_repo(project_dir: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = Path::new(project_dir.trim());
        if project_dir.trim().is_empty() || !root.exists() {
            return Err("Project directory does not exist".to_string());
        }
        let gitignore_path = root.join(".gitignore");
        if !gitignore_path.exists() {
            let _ = std::fs::write(&gitignore_path, DEFAULT_MOD_GITIGNORE);
        }
        run_git_checked(root, &["init"], None)?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Failed to initialize Git repository: {e}"))?
}

pub(crate) fn has_head_commit(project_dir: &Path) -> bool {
    run_git(project_dir, &["rev-parse", "--verify", "HEAD"], None)
        .map(|output| output.status.success())
        .unwrap_or(false)
}

pub(crate) fn ensure_repo_and_set_origin(project_dir: &Path, remote_url: &str) -> Result<(), String> {
    if !project_dir.exists() {
        return Err("Project directory does not exist".to_string());
    }
    let gitignore_path = project_dir.join(".gitignore");
    if !gitignore_path.exists() {
        let _ = std::fs::write(&gitignore_path, DEFAULT_MOD_GITIGNORE);
    }
    let toplevel = match lookup_repo_toplevel(Some(project_dir))? {
        RepoLookup::Ready(p) => p,
        RepoLookup::NotARepository => {
            run_git_checked(project_dir, &["init"], None)?;
            project_dir.to_path_buf()
        }
        RepoLookup::NoWorkspace => return Err("Project directory does not exist".to_string()),
        RepoLookup::GitNotInstalled => {
            return Err("Git is not installed or not found on PATH".to_string());
        }
    };
    let has_origin = run_git(&toplevel, &["remote", "get-url", "origin"], None)
        .map(|output| output.status.success())
        .unwrap_or(false);
    if has_origin {
        run_git_checked(&toplevel, &["remote", "set-url", "origin", remote_url], None)?;
    } else {
        run_git_checked(&toplevel, &["remote", "add", "origin", remote_url], None)?;
    }
    Ok(())
}

/// Clones `clone_url` into `dest_dir` using an optional GitHub token passed via
/// `GIT_CONFIG_*` extraheader (never embedded in the URL or printed in logs).
/// Returns `Ok(true)` if `dest_dir` is already a Git repository (open immediately),
/// or `Ok(false)` if freshly cloned.
pub(crate) fn clone_repository(
    clone_url: &str,
    dest_dir: &Path,
    token: Option<&str>,
) -> Result<bool, String> {
    if dest_dir.join(".git").exists() {
        return Ok(true);
    }
    if dest_dir.exists() {
        if dest_dir.is_file() {
            return Err(format!(
                "Destination path exists and is a file: {}",
                dest_dir.display()
            ));
        }
        let mut entries = std::fs::read_dir(dest_dir)
            .map_err(|e| format!("Failed to inspect destination directory: {e}"))?;
        if entries.next().is_some() {
            return Err(format!(
                "Destination directory already exists and is not empty: {}",
                dest_dir.display()
            ));
        }
    }

    let parent = dest_dir
        .parent()
        .ok_or_else(|| "Invalid destination path".to_string())?;
    if !parent.exists() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create destination parent directory: {e}"))?;
    }

    let dest_str = dest_dir
        .to_str()
        .ok_or_else(|| "Invalid destination path encoding".to_string())?;

    run_git_checked_with_timeout(
        parent,
        &["clone", "--", clone_url, dest_str],
        token,
        CLONE_GIT_TIMEOUT,
    )?;

    Ok(false)
}

