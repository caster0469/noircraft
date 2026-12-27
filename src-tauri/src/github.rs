use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;
use std::time::Duration;

const GITHUB_API_BASE: &str = "https://api.github.com";
const SETUP_HINT: &str =
    "gh auth login を実行するか、環境変数 GITHUB_TOKEN / NOIRCRAFT_GITHUB_TOKEN を設定してください。";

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
        .timeout(Duration::from_secs(15))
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
