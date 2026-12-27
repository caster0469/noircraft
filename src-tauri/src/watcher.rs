use notify::event::ModifyKind;
use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::BTreeSet;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

const DEBOUNCE_WINDOW: Duration = Duration::from_millis(300);
const POLL_SLICE: Duration = Duration::from_millis(60);

const IGNORED_DIRS: &[&str] = &[".git", "build", ".gradle", "run", "target", "node_modules"];
const WATCHED_ROOT_FILES: &[&str] = &["build.gradle", "gradle.properties", "settings.gradle"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectFilesChangedEvent {
    pub project_dir: String,
    pub paths: Vec<String>,
}

struct ActiveWatcher {
    canonical_dir: PathBuf,
    stopped: Arc<AtomicBool>,
    _watcher: RecommendedWatcher,
}

impl Drop for ActiveWatcher {
    fn drop(&mut self) {
        self.stopped.store(true, Ordering::SeqCst);
    }
}

#[derive(Default)]
pub struct WatcherState {
    active: Mutex<Option<ActiveWatcher>>,
}

fn is_relevant_event_kind(kind: &EventKind) -> bool {
    match kind {
        EventKind::Create(_) | EventKind::Remove(_) | EventKind::Any => true,
        EventKind::Modify(modify_kind) => !matches!(modify_kind, ModifyKind::Metadata(_)),
        EventKind::Access(_) | EventKind::Other => false,
    }
}

fn has_ignored_component(path: &Path) -> bool {
    path.components().any(|comp| {
        if let Component::Normal(name) = comp {
            if let Some(s) = name.to_str() {
                return IGNORED_DIRS.contains(&s);
            }
        }
        false
    })
}

fn strip_project_prefix(path: &Path, raw_root: &Path, canonical_root: &Path) -> Option<PathBuf> {
    if let Ok(rel) = path.strip_prefix(canonical_root) {
        return Some(rel.to_path_buf());
    }
    if let Ok(rel) = path.strip_prefix(raw_root) {
        return Some(rel.to_path_buf());
    }
    None
}

fn normalize_rel_path(rel: &Path) -> Option<String> {
    if rel.as_os_str().is_empty() || has_ignored_component(rel) {
        return None;
    }

    let mut parts = Vec::new();
    for comp in rel.components() {
        match comp {
            Component::Normal(s) => {
                let text = s.to_str()?;
                if IGNORED_DIRS.contains(&text) {
                    return None;
                }
                parts.push(text);
            }
            Component::CurDir => {}
            _ => return None,
        }
    }

    if parts.is_empty() {
        return None;
    }

    let is_under_src = parts[0] == "src";
    let is_watched_root_file = parts.len() == 1 && WATCHED_ROOT_FILES.contains(&parts[0]);

    if !is_under_src && !is_watched_root_file {
        return None;
    }

    Some(parts.join("/"))
}

fn collect_event_paths(
    event: &Event,
    raw_root: &Path,
    canonical_root: &Path,
) -> Vec<String> {
    if !is_relevant_event_kind(&event.kind) {
        return Vec::new();
    }

    let mut out = Vec::new();
    for path in &event.paths {
        if let Some(rel) = strip_project_prefix(path, raw_root, canonical_root) {
            if let Some(normalized) = normalize_rel_path(&rel) {
                out.push(normalized);
            }
        }
    }
    out
}

fn spawn_debounce_loop(
    app: AppHandle,
    project_dir_str: String,
    raw_root: PathBuf,
    canonical_root: PathBuf,
    rx: mpsc::Receiver<notify::Result<Event>>,
    stopped: Arc<AtomicBool>,
) {
    std::thread::Builder::new()
        .name("noircraft-file-watcher".to_string())
        .spawn(move || {
            let mut pending: BTreeSet<String> = BTreeSet::new();
            let mut deadline: Option<Instant> = None;

            loop {
                if stopped.load(Ordering::SeqCst) {
                    break;
                }

                let timeout = match deadline {
                    Some(dl) => {
                        let now = Instant::now();
                        if now >= dl {
                            let paths: Vec<String> = std::mem::take(&mut pending).into_iter().collect();
                            deadline = None;
                            if !paths.is_empty() {
                                let _ = app.emit(
                                    "project-files-changed",
                                    ProjectFilesChangedEvent {
                                        project_dir: project_dir_str.clone(),
                                        paths,
                                    },
                                );
                            }
                            POLL_SLICE
                        } else {
                            dl.duration_since(now).min(POLL_SLICE)
                        }
                    }
                    None => POLL_SLICE,
                };

                match rx.recv_timeout(timeout) {
                    Ok(Ok(event)) => {
                        let changed = collect_event_paths(&event, &raw_root, &canonical_root);
                        if !changed.is_empty() {
                            for rel in changed {
                                pending.insert(rel);
                            }
                            deadline = Some(Instant::now() + DEBOUNCE_WINDOW);
                        }
                    }
                    Ok(Err(_)) => {
                        // Ignore transient watcher errors to avoid spamming UI
                    }
                    Err(mpsc::RecvTimeoutError::Timeout) => {
                        if let Some(dl) = deadline {
                            if Instant::now() >= dl && !pending.is_empty() {
                                let paths: Vec<String> =
                                    std::mem::take(&mut pending).into_iter().collect();
                                deadline = None;
                                let _ = app.emit(
                                    "project-files-changed",
                                    ProjectFilesChangedEvent {
                                        project_dir: project_dir_str.clone(),
                                        paths,
                                    },
                                );
                            }
                        }
                    }
                    Err(mpsc::RecvTimeoutError::Disconnected) => {
                        break;
                    }
                }
            }
        })
        .ok();
}

#[tauri::command]
pub fn start_project_watcher(
    app: AppHandle,
    state: State<'_, WatcherState>,
    project_dir: String,
) -> Result<(), String> {
    let trimmed = project_dir.trim();
    if trimmed.is_empty() {
        return Err("Project directory cannot be empty".to_string());
    }

    let raw_root = PathBuf::from(trimmed);
    if !raw_root.is_dir() {
        return Err(format!("Project directory does not exist: {}", trimmed));
    }

    let canonical_root = raw_root
        .canonicalize()
        .unwrap_or_else(|_| raw_root.clone());

    let mut guard = state
        .active
        .lock()
        .map_err(|_| "Watcher state lock poisoned".to_string())?;

    // Already watching this exact project directory.
    if let Some(existing) = guard.as_ref() {
        if existing.canonical_dir == canonical_root {
            return Ok(());
        }
    }

    // Stop any previous watcher before creating the new one.
    *guard = None;

    let (tx, rx) = mpsc::channel::<notify::Result<Event>>();
    let mut watcher = notify::recommended_watcher(move |res| {
        let _ = tx.send(res);
    })
    .map_err(|e| format!("Failed to initialize file watcher: {}", e))?;

    // Watch project root non-recursively so atomic saves/creation of
    // build.gradle, gradle.properties, settings.gradle are caught reliably
    // without descending into .git/, build/, .gradle/, or run/.
    watcher
        .watch(&canonical_root, RecursiveMode::NonRecursive)
        .map_err(|e| format!("Failed to watch project root: {}", e))?;

    // Watch src/ recursively if present.
    let src_dir = canonical_root.join("src");
    if src_dir.is_dir() {
        watcher
            .watch(&src_dir, RecursiveMode::Recursive)
            .map_err(|e| format!("Failed to watch src directory: {}", e))?;
    }

    let stopped = Arc::new(AtomicBool::new(false));
    spawn_debounce_loop(
        app,
        trimmed.to_string(),
        raw_root,
        canonical_root.clone(),
        rx,
        stopped.clone(),
    );

    *guard = Some(ActiveWatcher {
        canonical_dir: canonical_root,
        stopped,
        _watcher: watcher,
    });

    Ok(())
}

#[tauri::command]
pub fn stop_project_watcher(state: State<'_, WatcherState>) -> Result<(), String> {
    let mut guard = state
        .active
        .lock()
        .map_err(|_| "Watcher state lock poisoned".to_string())?;
    *guard = None;
    Ok(())
}
