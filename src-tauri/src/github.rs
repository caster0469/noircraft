use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

const GITHUB_API_BASE: &str = "https://api.github.com";
const DEVICE_CODE_URL: &str = "https://github.com/login/device/code";
const ACCESS_TOKEN_URL: &str = "https://github.com/login/oauth/access_token";
const USER_API_URL: &str = "https://api.github.com/user";
const USER_REPOS_API_URL: &str =
    "https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member";
const OAUTH_SCOPE: &str = "repo read:user";
const DEFAULT_GITHUB_CLIENT_ID: &str = "Ov23liaR5rARHXypw2G6";
const TOKEN_FILE_NAME: &str = "github_auth.json";
const SETUP_HINT: &str =
    "「GitHub でログイン」から認証するか、gh auth login / 環境変数 GITHUB_TOKEN を設定してください。";

static TOKEN_FILE_PATH: OnceLock<PathBuf> = OnceLock::new();

pub(crate) fn init_token_store(app: &AppHandle) {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = TOKEN_FILE_PATH.set(dir.join(TOKEN_FILE_NAME));
    }
}

fn token_file_path(app: Option<&AppHandle>) -> Result<PathBuf, String> {
    if let Some(cached) = TOKEN_FILE_PATH.get() {
        return Ok(cached.clone());
    }
    if let Some(handle) = app {
        let dir = handle
            .path()
            .app_data_dir()
            .map_err(|e| format!("Failed to resolve app data directory: {e}"))?;
        let path = dir.join(TOKEN_FILE_NAME);
        let _ = TOKEN_FILE_PATH.set(path.clone());
        return Ok(path);
    }
    Err("GitHub token store is not initialized".to_string())
}

#[derive(Deserialize, Serialize)]
struct StoredAuth {
    access_token: String,
}

fn save_oauth_token(app: &AppHandle, token: &str) -> Result<(), String> {
    let path = token_file_path(Some(app))?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create app data directory: {e}"))?;
    }
    let payload = StoredAuth {
        access_token: token.to_string(),
    };
    let json = serde_json::to_string(&payload)
        .map_err(|e| format!("Failed to serialize auth state: {e}"))?;
    std::fs::write(&path, json).map_err(|e| format!("Failed to save GitHub auth token: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

pub(crate) fn load_oauth_token(app: Option<&AppHandle>) -> Option<String> {
    let path = token_file_path(app).ok()?;
    let raw = std::fs::read_to_string(path).ok()?;
    let stored: StoredAuth = serde_json::from_str(&raw).ok()?;
    let trimmed = stored.access_token.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn delete_oauth_token(app: Option<&AppHandle>) -> Result<(), String> {
    let path = match token_file_path(app) {
        Ok(p) => p,
        Err(_) => return Ok(()),
    };
    if path.exists() {
        std::fs::remove_file(&path)
            .map_err(|e| format!("Failed to remove GitHub auth token: {e}"))?;
    }
    Ok(())
}

fn github_client_id() -> String {
    for key in ["NOIRCRAFT_GITHUB_CLIENT_ID", "NOIR_GITHUB_CLIENT_ID"] {
        if let Ok(value) = std::env::var(key) {
            let trimmed = value.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }
    if let Some(value) = option_env!("NOIRCRAFT_GITHUB_CLIENT_ID") {
        let trimmed = value.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if let Some(value) = option_env!("NOIR_GITHUB_CLIENT_ID") {
        let trimmed = value.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    DEFAULT_GITHUB_CLIENT_ID.to_string()
}

struct PendingDeviceFlow {
    device_code: String,
    interval: u64,
    expires_at: Instant,
}

#[derive(Default)]
pub struct GitHubAuthState {
    pending: Mutex<Option<PendingDeviceFlow>>,
}

fn clear_pending(state: &GitHubAuthState) {
    if let Ok(mut pending) = state.pending.lock() {
        *pending = None;
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubUser {
    pub login: String,
    pub avatar_url: String,
    pub name: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubAuthStatus {
    pub authenticated: bool,
    pub user: Option<GitHubUser>,
    pub auth_source: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceFlowStart {
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum DevicePollResult {
    Pending,
    SlowDown { interval: u64 },
    Authorized { user: GitHubUser },
    Expired,
    Denied,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubRepoItem {
    pub name: String,
    pub full_name: String,
    pub private: bool,
    pub updated_at: String,
    pub clone_url: String,
    pub default_branch: String,
    pub description: Option<String>,
    pub already_cloned: bool,
    pub local_path: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubCloneResult {
    pub project_dir: String,
    pub repo_name: String,
    pub already_existed: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubCreateRepoResult {
    pub name: String,
    pub full_name: String,
    pub clone_url: String,
    pub html_url: String,
    pub private: bool,
    pub origin_connected: bool,
    pub pushed: bool,
    pub push_error: Option<String>,
}

#[derive(Deserialize)]
struct DeviceCodeApiResponse {
    device_code: Option<String>,
    user_code: Option<String>,
    verification_uri: Option<String>,
    expires_in: Option<u64>,
    interval: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Deserialize)]
struct AccessTokenApiResponse {
    access_token: Option<String>,
    error: Option<String>,
    error_description: Option<String>,
    interval: Option<u64>,
}

#[derive(Deserialize)]
struct GitHubUserApiResponse {
    login: String,
    avatar_url: String,
    name: Option<String>,
}

#[derive(Deserialize)]
struct GitHubRepoApi {
    name: String,
    full_name: String,
    private: bool,
    updated_at: String,
    clone_url: String,
    default_branch: Option<String>,
    description: Option<String>,
}

#[derive(Deserialize)]
struct GitHubCreatedRepoApi {
    name: String,
    full_name: String,
    private: bool,
    clone_url: String,
    html_url: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GitHubRepo {
    pub owner: String,
    pub repo: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PrRepoState {
    Ready,
    NotAuthenticated,
    NoWorkspace,
    NotARepository,
    NotGitHubRemote,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubPullRequest {
    pub number: u64,
    pub title: String,
    pub body: String,
    pub state: String,
    pub head_ref: String,
    pub base_ref: String,
    pub author: String,
    pub draft: bool,
    pub merged_at: Option<String>,
    pub html_url: String,
    pub updated_at: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubPrListResult {
    pub state: PrRepoState,
    pub owner: Option<String>,
    pub repo: Option<String>,
    pub default_branch: Option<String>,
    pub branches: Vec<String>,
    pub auth_source: Option<String>,
    pub setup_hint: Option<String>,
    pub pull_requests: Vec<GitHubPullRequest>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubPrDiffFile {
    pub filename: String,
    pub status: String,
    pub additions: u32,
    pub deletions: u32,
    pub patch: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHubPrDiff {
    pub number: u64,
    pub raw_diff: String,
    pub files: Vec<GitHubPrDiffFile>,
}

#[derive(Deserialize)]
struct GitHubRepoDetailApi {
    default_branch: String,
}

#[derive(Deserialize)]
struct GitHubBranchApi {
    name: String,
}

#[derive(Deserialize)]
struct GitHubPrBranchApi {
    #[serde(rename = "ref")]
    branch_ref: String,
}

#[derive(Deserialize)]
struct GitHubPrAuthorApi {
    login: String,
}

#[derive(Deserialize)]
struct GitHubPrApi {
    number: u64,
    title: String,
    body: Option<String>,
    state: String,
    merged_at: Option<String>,
    html_url: String,
    draft: Option<bool>,
    updated_at: String,
    user: Option<GitHubPrAuthorApi>,
    head: GitHubPrBranchApi,
    base: GitHubPrBranchApi,
}

#[derive(Deserialize)]
struct GitHubPrFileApi {
    filename: String,
    status: String,
    additions: u32,
    deletions: u32,
    patch: Option<String>,
}

#[derive(Serialize)]
struct CreatePrPayload<'a> {
    title: &'a str,
    body: &'a str,
    head: &'a str,
    base: &'a str,
    draft: bool,
}

impl From<GitHubPrApi> for GitHubPullRequest {
    fn from(pr: GitHubPrApi) -> Self {
        let normalized_state = if pr.merged_at.is_some() {
            "merged".to_string()
        } else {
            pr.state.to_lowercase()
        };
        Self {
            number: pr.number,
            title: pr.title,
            body: pr.body.unwrap_or_default(),
            state: normalized_state,
            head_ref: pr.head.branch_ref,
            base_ref: pr.base.branch_ref,
            author: pr
                .user
                .map(|u| u.login)
                .unwrap_or_else(|| "unknown".to_string()),
            draft: pr.draft.unwrap_or(false),
            merged_at: pr.merged_at,
            html_url: pr.html_url,
            updated_at: pr.updated_at,
        }
    }
}

pub(crate) fn resolve_token() -> Option<(String, &'static str)> {
    if let Some(token) = load_oauth_token(None) {
        return Some((token, "oauth"));
    }

    for key in ["NOIRCRAFT_GITHUB_TOKEN", "GITHUB_TOKEN", "GH_TOKEN"] {
        if let Ok(val) = std::env::var(key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                return Some((trimmed.to_string(), "env"));
            }
        }
    }

    let mut command = Command::new("gh");
    command.args(["auth", "token", "--hostname", "github.com"]);
    command.env("GH_PROMPT_DISABLED", "1");
    command.env("NO_COLOR", "1");
    crate::git::configure_command(&mut command);
    let child = command.spawn().ok()?;
    let output = crate::git::wait_with_timeout(child, Duration::from_secs(5), "gh auth token").ok()?;
    if output.status.success() {
        let token = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if !token.is_empty() {
            return Some((token, "gh"));
        }
    }
    None
}

fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(8))
        .user_agent("NoirCraft")
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))
}

fn is_valid_repo_segment(segment: &str) -> bool {
    !segment.is_empty()
        && segment != "."
        && segment != ".."
        && !segment.contains('/')
        && !segment.contains('\\')
        && !segment.contains('?')
        && !segment.contains('#')
        && !segment.chars().any(|ch| ch.is_whitespace() || ch.is_control())
}

pub fn parse_github_repo(remote_url: &str) -> Option<GitHubRepo> {
    let trimmed = remote_url.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return None;
    }

    let path = if let Some(rest) = trimmed.strip_prefix("git@github.com:") {
        rest
    } else if let Some(rest) = trimmed.strip_prefix("ssh://git@github.com/") {
        rest
    } else if let Some(rest) = trimmed.strip_prefix("https://github.com/") {
        rest
    } else if let Some(rest) = trimmed.strip_prefix("http://github.com/") {
        rest
    } else {
        return None;
    };

    let clean = path.trim_start_matches('/').trim_end_matches('/');
    let clean = clean.strip_suffix(".git").unwrap_or(clean);
    let mut parts = clean.split('/');
    let owner = parts.next()?;
    let repo = parts.next()?;
    if parts.next().is_some() {
        return None;
    }
    if !is_valid_repo_segment(owner) || !is_valid_repo_segment(repo) {
        return None;
    }
    Some(GitHubRepo {
        owner: owner.to_string(),
        repo: repo.to_string(),
    })
}

fn decode_html_entities(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(amp_idx) = rest.find('&') {
        out.push_str(&rest[..amp_idx]);
        let after_amp = &rest[amp_idx..];
        if let Some(semi_idx) = after_amp.find(';') {
            let entity = &after_amp[1..semi_idx];
            let decoded_char = match entity {
                "amp" => Some('&'),
                "lt" => Some('<'),
                "gt" => Some('>'),
                "quot" => Some('"'),
                "apos" => Some('\''),
                _ if entity.starts_with("#x") || entity.starts_with("#X") => {
                    u32::from_str_radix(&entity[2..], 16)
                        .ok()
                        .and_then(char::from_u32)
                }
                _ => {
                    if let Some(digits) = entity.strip_prefix('#') {
                        digits.parse::<u32>().ok().and_then(char::from_u32)
                    } else {
                        None
                    }
                }
            };
            if let Some(ch) = decoded_char {
                out.push(ch);
                rest = &after_amp[semi_idx + 1..];
                continue;
            }
        }
        out.push('&');
        rest = &rest[amp_idx + 1..];
    }
    out.push_str(rest);
    out
}

fn format_api_error_message(
    status: reqwest::StatusCode,
    rate_limit_remaining: Option<&str>,
    body_text: &str,
) -> String {
    if status == reqwest::StatusCode::TOO_MANY_REQUESTS
        || (status == reqwest::StatusCode::FORBIDDEN && rate_limit_remaining == Some("0"))
    {
        return "GitHub API rate limit exceeded".to_string();
    }

    let parsed: serde_json::Value = match serde_json::from_str(body_text) {
        Ok(value) => value,
        Err(_) => {
            if body_text.to_lowercase().contains("rate limit") {
                return "GitHub API rate limit exceeded".to_string();
            }
            return format!("GitHub API returned HTTP {status}");
        }
    };

    let top_message = parsed
        .get("message")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let mut details: Vec<String> = Vec::new();
    if let Some(errors) = parsed.get("errors").and_then(|v| v.as_array()) {
        for item in errors {
            if let Some(text) = item.as_str().map(str::trim).filter(|s| !s.is_empty()) {
                details.push(text.to_string());
            } else if let Some(msg) = item
                .get("message")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                details.push(msg.to_string());
            } else if let Some(code) = item
                .get("code")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                details.push(code.to_string());
            }
        }
    }

    let raw = if !details.is_empty() {
        let joined = details.join("; ");
        match top_message {
            Some(msg) if !msg.eq_ignore_ascii_case("Validation Failed") && !joined.contains(msg) => {
                format!("{msg}: {joined}")
            }
            _ => joined,
        }
    } else if let Some(msg) = top_message {
        msg.to_string()
    } else {
        format!("GitHub API returned HTTP {status}")
    };

    let decoded = decode_html_entities(&raw);
    let normalized = decoded.split_whitespace().collect::<Vec<_>>().join(" ");
    if normalized.is_empty() {
        return format!("GitHub API returned HTTP {status}");
    }
    const MAX_LEN: usize = 240;
    if normalized.chars().count() > MAX_LEN {
        let truncated: String = normalized.chars().take(MAX_LEN - 1).collect();
        format!("{truncated}…")
    } else {
        normalized
    }
}

async fn extract_api_error(response: reqwest::Response) -> String {
    let status = response.status();
    let remaining = response
        .headers()
        .get("x-ratelimit-remaining")
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);
    let body = response.text().await.unwrap_or_default();
    format_api_error_message(status, remaining.as_deref(), &body)
}

enum WorkspaceRepoInfo {
    Ready(GitHubRepo),
    NoWorkspace,
    NotARepository,
    NotGitHubRemote,
}

async fn resolve_workspace_repo(project_dir: Option<PathBuf>) -> Result<WorkspaceRepoInfo, String> {
    let remote = tauri::async_runtime::spawn_blocking(move || {
        crate::git::origin_remote_url(project_dir.as_deref())
    })
    .await
    .map_err(|e| format!("Failed to inspect git repository: {e}"))?;

    match remote {
        Ok(Some(url)) => match parse_github_repo(&url) {
            Some(repo) => Ok(WorkspaceRepoInfo::Ready(repo)),
            None => Ok(WorkspaceRepoInfo::NotGitHubRemote),
        },
        Ok(None) => Ok(WorkspaceRepoInfo::NotGitHubRemote),
        Err(crate::git::RepoLookupError::NoWorkspace) => Ok(WorkspaceRepoInfo::NoWorkspace),
        Err(
            crate::git::RepoLookupError::NotARepository
            | crate::git::RepoLookupError::GitNotInstalled,
        ) => Ok(WorkspaceRepoInfo::NotARepository),
        Err(crate::git::RepoLookupError::Failed(msg)) => Err(msg),
    }
}

fn empty_pr_list(state: PrRepoState, owner: Option<String>, repo: Option<String>, hint: Option<String>) -> GitHubPrListResult {
    GitHubPrListResult {
        state,
        owner,
        repo,
        default_branch: None,
        branches: Vec::new(),
        auth_source: None,
        setup_hint: hint,
        pull_requests: Vec::new(),
    }
}

#[tauri::command]
pub async fn github_list_prs(
    project_dir: Option<String>,
    state: Option<String>,
) -> Result<GitHubPrListResult, String> {
    let root = project_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);

    let repo = match resolve_workspace_repo(root).await? {
        WorkspaceRepoInfo::Ready(r) => r,
        WorkspaceRepoInfo::NoWorkspace => {
            return Ok(empty_pr_list(PrRepoState::NoWorkspace, None, None, None));
        }
        WorkspaceRepoInfo::NotARepository => {
            return Ok(empty_pr_list(
                PrRepoState::NotARepository,
                None,
                None,
                Some("まずは「変更」タブから Git リポジトリを初期化してください。".to_string()),
            ));
        }
        WorkspaceRepoInfo::NotGitHubRemote => {
            return Ok(empty_pr_list(
                PrRepoState::NotGitHubRemote,
                None,
                None,
                Some("origin リモートが github.com に設定されていません。".to_string()),
            ));
        }
    };

    let token_opt = tauri::async_runtime::spawn_blocking(resolve_token)
        .await
        .map_err(|e| format!("Failed to resolve GitHub token: {e}"))?;

    let Some((token, auth_source)) = token_opt else {
        return Ok(empty_pr_list(
            PrRepoState::NotAuthenticated,
            Some(repo.owner),
            Some(repo.repo),
            Some(SETUP_HINT.to_string()),
        ));
    };

    let filter = state
        .as_deref()
        .map(|s| s.trim().to_lowercase())
        .unwrap_or_else(|| "all".to_string());
    let api_state = match filter.as_str() {
        "open" => "open",
        "merged" => "closed",
        _ => "all",
    };

    let client = http_client()?;
    let pulls_url = format!(
        "{GITHUB_API_BASE}/repos/{}/{}/pulls?state={api_state}&sort=updated&direction=desc&per_page=30",
        repo.owner, repo.repo
    );
    let repo_url = format!("{GITHUB_API_BASE}/repos/{}/{}", repo.owner, repo.repo);
    let branches_url = format!(
        "{GITHUB_API_BASE}/repos/{}/{}/branches?per_page=100",
        repo.owner, repo.repo
    );

    let (pulls_res, repo_res, branches_res) = tokio::join!(
        client
            .get(&pulls_url)
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .send(),
        client
            .get(&repo_url)
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .send(),
        client
            .get(&branches_url)
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .send(),
    );

    let pulls_response = pulls_res.map_err(|e| format!("GitHub network error: {e}"))?;
    if pulls_response.status() == reqwest::StatusCode::UNAUTHORIZED {
        if auth_source == "oauth" {
            let _ = delete_oauth_token(None);
        }
        return Ok(empty_pr_list(
            PrRepoState::NotAuthenticated,
            Some(repo.owner),
            Some(repo.repo),
            Some(SETUP_HINT.to_string()),
        ));
    }
    if !pulls_response.status().is_success() {
        return Err(extract_api_error(pulls_response).await);
    }

    let pulls_text = pulls_response
        .text()
        .await
        .map_err(|e| format!("Failed to read PR response: {e}"))?;
    let raw_prs: Vec<GitHubPrApi> =
        serde_json::from_str(&pulls_text).map_err(|e| format!("Failed to parse PR JSON: {e}"))?;

    let pull_requests: Vec<GitHubPullRequest> = raw_prs
        .into_iter()
        .map(GitHubPullRequest::from)
        .filter(|pr| match filter.as_str() {
            "open" => pr.state == "open",
            "merged" => pr.state == "merged",
            _ => pr.state == "open" || pr.state == "merged",
        })
        .collect();

    let mut default_branch = None;
    if let Ok(resp) = repo_res {
        if resp.status().is_success() {
            if let Ok(text) = resp.text().await {
                if let Ok(detail) = serde_json::from_str::<GitHubRepoDetailApi>(&text) {
                    default_branch = Some(detail.default_branch);
                }
            }
        }
    }

    let mut branches = Vec::new();
    if let Some(ref def) = default_branch {
        branches.push(def.clone());
    }
    if let Ok(resp) = branches_res {
        if resp.status().is_success() {
            if let Ok(text) = resp.text().await {
                if let Ok(list) = serde_json::from_str::<Vec<GitHubBranchApi>>(&text) {
                    for item in list {
                        if !branches.contains(&item.name) {
                            branches.push(item.name);
                        }
                    }
                }
            }
        }
    }

    Ok(GitHubPrListResult {
        state: PrRepoState::Ready,
        owner: Some(repo.owner),
        repo: Some(repo.repo),
        default_branch,
        branches,
        auth_source: Some(auth_source.to_string()),
        setup_hint: None,
        pull_requests,
    })
}

#[tauri::command]
pub async fn github_create_pr(
    project_dir: String,
    title: String,
    body: String,
    base: String,
    draft: bool,
) -> Result<GitHubPullRequest, String> {
    let trimmed_title = title.trim().to_string();
    let trimmed_base = base.trim().to_string();
    if trimmed_title.is_empty() {
        return Err("Pull request title is required".to_string());
    }
    if trimmed_base.is_empty() {
        return Err("Base branch is required".to_string());
    }

    let root = PathBuf::from(project_dir.trim());
    let repo = match resolve_workspace_repo(Some(root.clone())).await? {
        WorkspaceRepoInfo::Ready(r) => r,
        WorkspaceRepoInfo::NoWorkspace => return Err("No project is open".to_string()),
        WorkspaceRepoInfo::NotARepository => return Err("Not a Git repository".to_string()),
        WorkspaceRepoInfo::NotGitHubRemote => {
            return Err("origin リモートが github.com に設定されていません。".to_string());
        }
    };

    let head = {
        let root_clone = root.clone();
        tauri::async_runtime::spawn_blocking(move || crate::git::current_branch_name(&root_clone))
            .await
            .map_err(|e| format!("Failed to resolve current branch: {e}"))??
    };

    let Some(head) = head else {
        return Err("Detached HEAD の状態ではプルリクエストを作成できません。".to_string());
    };
    if head == trimmed_base {
        return Err("作業ブランチとベースブランチは異なるブランチを指定してください。".to_string());
    }

    let token_opt = tauri::async_runtime::spawn_blocking(resolve_token)
        .await
        .map_err(|e| format!("Failed to resolve GitHub token: {e}"))?;
    let Some((token, _)) = token_opt else {
        return Err(SETUP_HINT.to_string());
    };

    {
        let root_clone = root.clone();
        let head_clone = head.clone();
        let token_clone = token.clone();
        tauri::async_runtime::spawn_blocking(move || {
            crate::git::push_branch(&root_clone, &head_clone, Some(&token_clone))
        })
        .await
        .map_err(|e| format!("Failed to push branch: {e}"))??;
    }

    let client = http_client()?;
    let url = format!("{GITHUB_API_BASE}/repos/{}/{}/pulls", repo.owner, repo.repo);
    let payload = CreatePrPayload {
        title: &trimmed_title,
        body: &body,
        head: &head,
        base: &trimmed_base,
        draft,
    };
    let json_body =
        serde_json::to_string(&payload).map_err(|e| format!("Failed to serialize PR body: {e}"))?;

    let response = client
        .post(&url)
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .header("Content-Type", "application/json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .body(json_body)
        .send()
        .await
        .map_err(|e| format!("GitHub network error: {e}"))?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Err(SETUP_HINT.to_string());
    }
    if !response.status().is_success() {
        return Err(extract_api_error(response).await);
    }

    let text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read created PR: {e}"))?;
    let created: GitHubPrApi =
        serde_json::from_str(&text).map_err(|e| format!("Failed to parse created PR: {e}"))?;
    Ok(GitHubPullRequest::from(created))
}

#[tauri::command]
pub async fn github_get_pr_diff(
    project_dir: String,
    pr_number: u64,
) -> Result<GitHubPrDiff, String> {
    let root = PathBuf::from(project_dir.trim());
    let repo = match resolve_workspace_repo(Some(root)).await? {
        WorkspaceRepoInfo::Ready(r) => r,
        WorkspaceRepoInfo::NoWorkspace => return Err("No project is open".to_string()),
        WorkspaceRepoInfo::NotARepository => return Err("Not a Git repository".to_string()),
        WorkspaceRepoInfo::NotGitHubRemote => {
            return Err("origin リモートが github.com に設定されていません。".to_string());
        }
    };

    let token_opt = tauri::async_runtime::spawn_blocking(resolve_token)
        .await
        .map_err(|e| format!("Failed to resolve GitHub token: {e}"))?;
    let Some((token, _)) = token_opt else {
        return Err(SETUP_HINT.to_string());
    };

    let client = http_client()?;
    let diff_url = format!(
        "{GITHUB_API_BASE}/repos/{}/{}/pulls/{pr_number}",
        repo.owner, repo.repo
    );
    let files_url = format!(
        "{GITHUB_API_BASE}/repos/{}/{}/pulls/{pr_number}/files?per_page=100",
        repo.owner, repo.repo
    );

    let (diff_res, files_res) = tokio::join!(
        client
            .get(&diff_url)
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github.v3.diff")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .send(),
        client
            .get(&files_url)
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .send(),
    );

    let diff_response = diff_res.map_err(|e| format!("GitHub network error: {e}"))?;
    if diff_response.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Err(SETUP_HINT.to_string());
    }
    if !diff_response.status().is_success() {
        return Err(extract_api_error(diff_response).await);
    }
    let raw_diff = diff_response
        .text()
        .await
        .map_err(|e| format!("Failed to read PR diff: {e}"))?;

    let mut files = Vec::new();
    if let Ok(resp) = files_res {
        if resp.status().is_success() {
            if let Ok(text) = resp.text().await {
                if let Ok(parsed) = serde_json::from_str::<Vec<GitHubPrFileApi>>(&text) {
                    files = parsed
                        .into_iter()
                        .map(|f| GitHubPrDiffFile {
                            filename: f.filename,
                            status: f.status,
                            additions: f.additions,
                            deletions: f.deletions,
                            patch: f.patch,
                        })
                        .collect();
                }
            }
        }
    }

    Ok(GitHubPrDiff {
        number: pr_number,
        raw_diff,
        files,
    })
}

enum UserFetch {
    Ok(GitHubUser),
    Unauthorized,
}

async fn fetch_user(client: &reqwest::Client, token: &str) -> Result<UserFetch, String> {
    let response = client
        .get(USER_API_URL)
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| format!("GitHub network error: {e}"))?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Ok(UserFetch::Unauthorized);
    }
    if !response.status().is_success() {
        return Err(extract_api_error(response).await);
    }

    let text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read GitHub user response: {e}"))?;
    let user: GitHubUserApiResponse =
        serde_json::from_str(&text).map_err(|e| format!("Failed to parse GitHub user JSON: {e}"))?;

    Ok(UserFetch::Ok(GitHubUser {
        login: user.login,
        avatar_url: user.avatar_url,
        name: user.name,
    }))
}

fn validate_github_https_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty()
        || !trimmed.starts_with("https://github.com/")
        || trimmed.chars().any(|ch| ch.is_control() || ch.is_whitespace())
    {
        return Err("Invalid GitHub URL".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_repo_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty()
        || trimmed == "."
        || trimmed == ".."
        || trimmed.starts_with('.')
        || trimmed.ends_with('.')
        || trimmed.starts_with('-')
        || trimmed.len() > 100
        || !trimmed
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' || ch == '.')
    {
        return Err(
            "リポジトリ名は半角英数字・ハイフン・アンダースコア・ドットのみ使用できます。".to_string(),
        );
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
pub async fn github_start_device_auth(
    state: State<'_, GitHubAuthState>,
) -> Result<DeviceFlowStart, String> {
    let client_id = github_client_id();
    let client = http_client()?;
    let body = serde_json::json!({
        "client_id": client_id,
        "scope": OAUTH_SCOPE,
    })
    .to_string();

    let response = client
        .post(DEVICE_CODE_URL)
        .header("Accept", "application/json")
        .header("Content-Type", "application/json")
        .body(body)
        .send()
        .await
        .map_err(|e| format!("GitHub network error: {e}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "GitHub device code request failed with HTTP {}",
            response.status()
        ));
    }

    let text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read device code response: {e}"))?;
    let payload: DeviceCodeApiResponse = serde_json::from_str(&text)
        .map_err(|e| format!("Failed to parse device code response: {e}"))?;

    if let Some(error) = payload.error {
        return Err(payload.error_description.unwrap_or(error));
    }

    let device_code = payload
        .device_code
        .ok_or_else(|| "Missing device_code in GitHub response".to_string())?;
    let user_code = payload
        .user_code
        .ok_or_else(|| "Missing user_code in GitHub response".to_string())?;
    let verification_uri = payload
        .verification_uri
        .unwrap_or_else(|| "https://github.com/login/device".to_string());
    let expires_in = payload.expires_in.unwrap_or(900);
    let interval = payload.interval.unwrap_or(5).max(1);

    let expires_at = Instant::now() + Duration::from_secs(expires_in);
    let mut pending = state
        .pending
        .lock()
        .map_err(|_| "Failed to acquire device flow state".to_string())?;
    *pending = Some(PendingDeviceFlow {
        device_code,
        interval,
        expires_at,
    });

    Ok(DeviceFlowStart {
        user_code,
        verification_uri,
        expires_in,
        interval,
    })
}

#[tauri::command]
pub async fn github_poll_device_auth(
    app: AppHandle,
    state: State<'_, GitHubAuthState>,
) -> Result<DevicePollResult, String> {
    let client_id = github_client_id();
    let (device_code, prev_interval) = {
        let mut pending = state
            .pending
            .lock()
            .map_err(|_| "Failed to acquire device flow state".to_string())?;
        let Some(flow) = pending.as_ref() else {
            return Err("No pending GitHub login flow".to_string());
        };
        if Instant::now() >= flow.expires_at {
            *pending = None;
            return Ok(DevicePollResult::Expired);
        }
        (flow.device_code.clone(), flow.interval)
    };

    let client = http_client()?;
    let body = serde_json::json!({
        "client_id": client_id,
        "device_code": device_code,
        "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
    })
    .to_string();

    let response = client
        .post(ACCESS_TOKEN_URL)
        .header("Accept", "application/json")
        .header("Content-Type", "application/json")
        .body(body)
        .send()
        .await
        .map_err(|e| format!("GitHub network error: {e}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "GitHub token poll failed with HTTP {}",
            response.status()
        ));
    }

    let text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read GitHub token response: {e}"))?;
    let payload: AccessTokenApiResponse = serde_json::from_str(&text)
        .map_err(|e| format!("Failed to parse GitHub token response: {e}"))?;

    if let Some(token) = payload.access_token {
        let user = match fetch_user(&client, &token).await? {
            UserFetch::Ok(user) => user,
            UserFetch::Unauthorized => {
                clear_pending(&state);
                return Err("GitHub rejected the newly issued access token".to_string());
            }
        };
        save_oauth_token(&app, &token)?;
        clear_pending(&state);
        return Ok(DevicePollResult::Authorized { user });
    }

    match payload.error.as_deref() {
        Some("authorization_pending") => Ok(DevicePollResult::Pending),
        Some("slow_down") => {
            let next_interval = payload.interval.unwrap_or(prev_interval + 5).max(5);
            if let Ok(mut pending) = state.pending.lock() {
                if let Some(flow) = pending.as_mut() {
                    flow.interval = next_interval;
                }
            }
            Ok(DevicePollResult::SlowDown {
                interval: next_interval,
            })
        }
        Some("expired_token") => {
            clear_pending(&state);
            Ok(DevicePollResult::Expired)
        }
        Some("access_denied") => {
            clear_pending(&state);
            Ok(DevicePollResult::Denied)
        }
        Some(other) => {
            clear_pending(&state);
            Err(payload
                .error_description
                .unwrap_or_else(|| other.to_string()))
        }
        None => {
            clear_pending(&state);
            Err("Unexpected response from GitHub token endpoint".to_string())
        }
    }
}

#[tauri::command]
pub async fn github_cancel_device_auth(state: State<'_, GitHubAuthState>) -> Result<(), String> {
    clear_pending(&state);
    Ok(())
}

#[tauri::command]
pub async fn github_get_user(app: AppHandle) -> Result<GitHubAuthStatus, String> {
    let Some(token) = load_oauth_token(Some(&app)) else {
        return Ok(GitHubAuthStatus {
            authenticated: false,
            user: None,
            auth_source: None,
        });
    };

    let client = http_client()?;
    match fetch_user(&client, &token).await? {
        UserFetch::Ok(user) => Ok(GitHubAuthStatus {
            authenticated: true,
            user: Some(user),
            auth_source: Some("oauth".to_string()),
        }),
        UserFetch::Unauthorized => {
            let _ = delete_oauth_token(Some(&app));
            Ok(GitHubAuthStatus {
                authenticated: false,
                user: None,
                auth_source: None,
            })
        }
    }
}

#[tauri::command]
pub async fn github_login_with_token(
    app: AppHandle,
    state: State<'_, GitHubAuthState>,
    token: String,
) -> Result<GitHubUser, String> {
    let trimmed = token.trim().to_string();
    if trimmed.is_empty() {
        return Err("Personal Access Token を入力してください。".to_string());
    }

    let client = http_client()?;
    let user = match fetch_user(&client, &trimmed).await? {
        UserFetch::Ok(user) => user,
        UserFetch::Unauthorized => {
            return Err("トークンが無効または期限切れです。".to_string());
        }
    };

    save_oauth_token(&app, &trimmed)?;
    clear_pending(&state);
    Ok(user)
}

#[tauri::command]
pub async fn github_logout(
    app: AppHandle,
    state: State<'_, GitHubAuthState>,
) -> Result<GitHubAuthStatus, String> {
    clear_pending(&state);
    delete_oauth_token(Some(&app))?;
    Ok(GitHubAuthStatus {
        authenticated: false,
        user: None,
        auth_source: None,
    })
}

#[tauri::command]
pub async fn github_open_url(url: String) -> Result<(), String> {
    let validated = validate_github_https_url(&url)?;
    tauri::async_runtime::spawn_blocking(move || {
        use std::process::Stdio;
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            let mut command = Command::new("cmd");
            command
                .args(["/C", "start", "", &validated])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .creation_flags(CREATE_NO_WINDOW);
            command
                .spawn()
                .map_err(|e| format!("Failed to open browser: {e}"))?;
        }
        #[cfg(target_os = "macos")]
        {
            Command::new("open")
                .arg(&validated)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| format!("Failed to open browser: {e}"))?;
        }
        #[cfg(all(unix, not(target_os = "macos")))]
        {
            Command::new("xdg-open")
                .arg(&validated)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| format!("Failed to open browser: {e}"))?;
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Failed to open browser: {e}"))?
}

#[tauri::command]
pub async fn github_list_repos(
    app: AppHandle,
    query: Option<String>,
) -> Result<Vec<GitHubRepoItem>, String> {
    let token_opt = tauri::async_runtime::spawn_blocking(resolve_token)
        .await
        .map_err(|e| format!("Failed to resolve GitHub token: {e}"))?;
    let Some((token, auth_source)) = token_opt else {
        return Err("NOT_AUTHENTICATED".to_string());
    };

    let client = http_client()?;
    let response = client
        .get(USER_REPOS_API_URL)
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| format!("GitHub network error: {e}"))?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        if auth_source == "oauth" {
            let _ = delete_oauth_token(Some(&app));
        }
        return Err("NOT_AUTHENTICATED".to_string());
    }
    if !response.status().is_success() {
        return Err(extract_api_error(response).await);
    }

    let text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read repositories response: {e}"))?;
    let raw_items: Vec<GitHubRepoApi> = serde_json::from_str(&text)
        .map_err(|e| format!("Failed to parse repositories JSON: {e}"))?;

    let projects_base = app.path().home_dir().ok().map(|h| h.join("NoirCraftProjects"));
    let needle = query
        .as_deref()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());

    let items = raw_items
        .into_iter()
        .filter(|repo| match &needle {
            None => true,
            Some(q) => {
                repo.full_name.to_lowercase().contains(q)
                    || repo.name.to_lowercase().contains(q)
                    || repo
                        .description
                        .as_deref()
                        .map(|d| d.to_lowercase().contains(q))
                        .unwrap_or(false)
            }
        })
        .map(|repo| {
            let candidate = projects_base.as_ref().map(|base| base.join(&repo.name));
            let already_cloned = candidate
                .as_ref()
                .map(|p| p.join(".git").exists())
                .unwrap_or(false);
            let local_path = if already_cloned {
                candidate.map(|p| p.to_string_lossy().to_string())
            } else {
                None
            };
            GitHubRepoItem {
                name: repo.name,
                full_name: repo.full_name,
                private: repo.private,
                updated_at: repo.updated_at,
                clone_url: repo.clone_url,
                default_branch: repo.default_branch.unwrap_or_else(|| "main".to_string()),
                description: repo.description,
                already_cloned,
                local_path,
            }
        })
        .collect();

    Ok(items)
}

#[tauri::command]
pub async fn github_clone_repo(
    app: AppHandle,
    clone_url: String,
    target_dir: Option<String>,
) -> Result<GitHubCloneResult, String> {
    let validated_url = validate_github_https_url(&clone_url)?;
    let parsed = parse_github_repo(&validated_url)
        .ok_or_else(|| "Invalid GitHub repository URL".to_string())?;
    let canonical_url = format!("https://github.com/{}/{}.git", parsed.owner, parsed.repo);
    let repo_name = validate_repo_name(&parsed.repo)?;

    let dest_dir = match target_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(custom) => PathBuf::from(custom),
        None => app
            .path()
            .home_dir()
            .map_err(|e| format!("Failed to resolve user home directory: {e}"))?
            .join("NoirCraftProjects")
            .join(&repo_name),
    };

    let dest_for_task = dest_dir.clone();
    let already_existed = tauri::async_runtime::spawn_blocking(move || {
        let token = resolve_token().map(|(t, _)| t);
        crate::git::clone_repository(&canonical_url, &dest_for_task, token.as_deref())
    })
    .await
    .map_err(|e| format!("Clone task failed: {e}"))??;

    Ok(GitHubCloneResult {
        project_dir: dest_dir.to_string_lossy().to_string(),
        repo_name,
        already_existed,
    })
}

#[tauri::command]
pub async fn github_create_repo(
    app: AppHandle,
    project_dir: Option<String>,
    name: String,
    is_private: bool,
    description: Option<String>,
) -> Result<GitHubCreateRepoResult, String> {
    let repo_name = validate_repo_name(&name)?;
    let token_opt = tauri::async_runtime::spawn_blocking(resolve_token)
        .await
        .map_err(|e| format!("Failed to resolve GitHub token: {e}"))?;
    let Some((token, auth_source)) = token_opt else {
        return Err("NOT_AUTHENTICATED".to_string());
    };

    let mut payload = serde_json::json!({
        "name": repo_name,
        "private": is_private,
        "auto_init": false,
    });
    if let Some(desc) = description.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        payload["description"] = serde_json::Value::String(desc.to_string());
    }

    let client = http_client()?;
    let response = client
        .post(format!("{GITHUB_API_BASE}/user/repos"))
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .header("Content-Type", "application/json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .body(payload.to_string())
        .send()
        .await
        .map_err(|e| format!("GitHub network error: {e}"))?;

    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        if auth_source == "oauth" {
            let _ = delete_oauth_token(Some(&app));
        }
        return Err("NOT_AUTHENTICATED".to_string());
    }
    if !response.status().is_success() {
        return Err(extract_api_error(response).await);
    }

    let text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read created repository: {e}"))?;
    let created: GitHubCreatedRepoApi = serde_json::from_str(&text)
        .map_err(|e| format!("Failed to parse created repository JSON: {e}"))?;

    let mut origin_connected = false;
    let mut pushed = false;
    let mut push_error = None;

    if let Some(dir) = project_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
    {
        if dir.exists() {
            let remote_url = created.clone_url.clone();
            let token_clone = token.clone();
            let (connected, did_push, err_msg) = tauri::async_runtime::spawn_blocking(move || {
                crate::git::ensure_repo_and_set_origin(&dir, &remote_url)?;
                if crate::git::has_head_commit(&dir) {
                    if let Ok(Some(branch)) = crate::git::current_branch_name(&dir) {
                        return match crate::git::push_branch(&dir, &branch, Some(&token_clone)) {
                            Ok(()) => Ok::<_, String>((true, true, None)),
                            Err(err) => Ok((
                                true,
                                false,
                                Some(crate::git::sanitize_output(&err, Some(&token_clone))),
                            )),
                        };
                    }
                }
                Ok((true, false, None))
            })
            .await
            .map_err(|e| format!("Failed to connect Git remote: {e}"))??;
            origin_connected = connected;
            pushed = did_push;
            push_error = err_msg;
        }
    }

    Ok(GitHubCreateRepoResult {
        name: created.name,
        full_name: created.full_name,
        clone_url: created.clone_url,
        html_url: created.html_url,
        private: created.private,
        origin_connected,
        pushed,
        push_error,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_repo_names() {
        assert!(validate_repo_name("my-mod_1.20").is_ok());
        assert!(validate_repo_name("").is_err());
        assert!(validate_repo_name("..").is_err());
        assert!(validate_repo_name("-flag").is_err());
        assert!(validate_repo_name("a/b").is_err());
        assert!(validate_repo_name(".hidden").is_err());
    }

    #[test]
    fn validates_github_https_urls_only() {
        assert!(validate_github_https_url("https://github.com/login/device").is_ok());
        assert!(validate_github_https_url("http://github.com/login/device").is_err());
        assert!(validate_github_https_url("https://evil.example/github.com/a").is_err());
    }
}
