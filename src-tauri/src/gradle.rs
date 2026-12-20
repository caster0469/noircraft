use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::{Child, Command};
use tokio::sync::{oneshot, Mutex};

const GRADLE_WRAPPER_JAR_URL: &str =
    "https://raw.githubusercontent.com/gradle/gradle/v8.8.0/gradle/wrapper/gradle-wrapper.jar";

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Default)]
pub struct GradleState {
    active: Arc<Mutex<Option<ActiveGradleRun>>>,
}

struct ActiveGradleRun {
    #[cfg_attr(not(windows), allow(dead_code))]
    pid: Option<u32>,
    stop_tx: Option<oneshot::Sender<()>>,
    cancelled: Arc<AtomicBool>,
}

struct ActiveRunGuard {
    active: Arc<Mutex<Option<ActiveGradleRun>>>,
}

impl Drop for ActiveRunGuard {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.active.try_lock() {
            *guard = None;
        } else {
            let active = self.active.clone();
            tokio::spawn(async move {
                let mut guard = active.lock().await;
                *guard = None;
            });
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GradleLogEvent {
    pub stream: String,
    pub line: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GradleExitEvent {
    pub task: String,
    pub code: Option<i32>,
    pub success: bool,
    pub cancelled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GradleTaskResult {
    pub code: Option<i32>,
    pub success: bool,
    pub cancelled: bool,
}

fn validate_gradle_task(task: &str) -> Result<(), String> {
    let trimmed = task.trim();
    if trimmed.is_empty() {
        return Err("Gradle task name cannot be empty".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == ':' || c == '-' || c == '_')
    {
        return Err(format!("Invalid Gradle task name: {}", trimmed));
    }
    Ok(())
}

pub fn ensure_gradle_wrapper_jar_sync(project_path: &Path) -> Result<(), String> {
    let jar_path = project_path.join("gradle").join("wrapper").join("gradle-wrapper.jar");
    if jar_path.is_file() {
        return Ok(());
    }
    if let Some(parent) = jar_path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create gradle/wrapper directory: {}", e))?;
    }

    let mut cmd = std::process::Command::new("curl");
    cmd.args(["-fsSL", "-o"])
        .arg(&jar_path)
        .arg(GRADLE_WRAPPER_JAR_URL);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd.output().map_err(|e| {
        format!(
            "gradle-wrapper.jar is missing and curl failed to execute: {}",
            e
        )
    })?;

    if !output.status.success() || !jar_path.is_file() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "Failed to download gradle-wrapper.jar: {}",
            stderr.trim()
        ));
    }

    Ok(())
}

async fn ensure_gradle_wrapper_jar(project_path: &Path) -> Result<(), String> {
    let jar_path = project_path.join("gradle").join("wrapper").join("gradle-wrapper.jar");
    if jar_path.is_file() {
        return Ok(());
    }
    if let Some(parent) = jar_path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("Failed to create gradle/wrapper directory: {}", e))?;
    }

    let mut cmd = Command::new("curl");
    cmd.args(["-fsSL", "-o"])
        .arg(&jar_path)
        .arg(GRADLE_WRAPPER_JAR_URL);

    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd.output().await.map_err(|e| {
        format!(
            "gradle-wrapper.jar is missing and curl failed to execute: {}",
            e
        )
    })?;

    if !output.status.success() || !jar_path.is_file() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "Failed to download gradle-wrapper.jar: {}",
            stderr.trim()
        ));
    }

    Ok(())
}

fn build_gradle_command(
    project_path: &Path,
    task: &str,
    java_home: Option<&str>,
) -> Result<(Command, String), String> {
    #[cfg(windows)]
    let (mut cmd, display_cmd) = {
        let wrapper = project_path.join("gradlew.bat");
        if !wrapper.is_file() {
            return Err(format!(
                "Gradle Wrapper (gradlew.bat) not found in {}",
                project_path.display()
            ));
        }
        let mut c = Command::new("cmd");
        c.arg("/C")
            .arg("gradlew.bat")
            .arg(task)
            .arg("--console=plain");
        c.creation_flags(CREATE_NO_WINDOW);
        (c, format!("cmd /C gradlew.bat {}", task))
    };

    #[cfg(not(windows))]
    let (mut cmd, display_cmd) = {
        let wrapper = project_path.join("gradlew");
        if !wrapper.is_file() {
            return Err(format!(
                "Gradle Wrapper (gradlew) not found in {}",
                project_path.display()
            ));
        }
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if let Ok(meta) = std::fs::metadata(&wrapper) {
                let mut perms = meta.permissions();
                if perms.mode() & 0o111 == 0 {
                    perms.set_mode(0o755);
                    let _ = std::fs::set_permissions(&wrapper, perms);
                }
            }
        }
        let mut c = Command::new("./gradlew");
        c.arg(task).arg("--console=plain");
        (c, format!("./gradlew {}", task))
    };

    cmd.current_dir(project_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(home) = java_home {
        let trimmed_home = home.trim();
        if !trimmed_home.is_empty() {
            let home_path = PathBuf::from(trimmed_home);
            let bin_path = home_path.join("bin");
            cmd.env("JAVA_HOME", &home_path);

            let mut paths = vec![bin_path];
            if let Some(existing) = std::env::var_os("PATH") {
                paths.extend(std::env::split_paths(&existing));
            }
            if let Ok(joined) = std::env::join_paths(paths) {
                cmd.env("PATH", joined);
            }
        }
    }

    Ok((cmd, display_cmd))
}

async fn terminate_child(child: &mut Child, pid: Option<u32>) {
    #[cfg(windows)]
    if let Some(id) = pid {
        let mut kill_cmd = Command::new("taskkill");
        kill_cmd
            .args(["/F", "/T", "/PID", &id.to_string()])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        let _ = kill_cmd.status().await;
    }

    #[cfg(not(windows))]
    let _ = pid;

    let _ = child.kill().await;
}

#[tauri::command]
pub async fn run_gradle_task(
    app: AppHandle,
    state: State<'_, GradleState>,
    project_dir: String,
    task: String,
    java_home: Option<String>,
) -> Result<GradleTaskResult, String> {
    let trimmed_task = task.trim().to_string();
    validate_gradle_task(&trimmed_task)?;

    let project_path = PathBuf::from(project_dir.trim());
    if !project_path.is_dir() {
        return Err(format!("Project directory does not exist: {}", project_dir));
    }

    {
        let guard = state.active.lock().await;
        if guard.is_some() {
            return Err("A Gradle task is already running".to_string());
        }
    }

    ensure_gradle_wrapper_jar(&project_path).await?;

    let (mut cmd, display_cmd) =
        build_gradle_command(&project_path, &trimmed_task, java_home.as_deref())?;

    let _ = app.emit(
        "gradle-log",
        GradleLogEvent {
            stream: "system".to_string(),
            line: format!("> {}", display_cmd),
        },
    );

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start Gradle ({}): {}", display_cmd, e))?;

    let pid = child.id();
    let (stop_tx, stop_rx) = oneshot::channel::<()>();
    let cancelled = Arc::new(AtomicBool::new(false));

    {
        let mut guard = state.active.lock().await;
        *guard = Some(ActiveGradleRun {
            pid,
            stop_tx: Some(stop_tx),
            cancelled: cancelled.clone(),
        });
    }
    let _run_guard = ActiveRunGuard {
        active: state.active.clone(),
    };

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let app_out = app.clone();
    let out_handle = tokio::spawn(async move {
        if let Some(out) = stdout {
            let mut lines = BufReader::new(out).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let _ = app_out.emit(
                    "gradle-log",
                    GradleLogEvent {
                        stream: "stdout".to_string(),
                        line,
                    },
                );
            }
        }
    });

    let app_err = app.clone();
    let err_handle = tokio::spawn(async move {
        if let Some(err) = stderr {
            let mut lines = BufReader::new(err).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let _ = app_err.emit(
                    "gradle-log",
                    GradleLogEvent {
                        stream: "stderr".to_string(),
                        line,
                    },
                );
            }
        }
    });

    let status = tokio::select! {
        res = child.wait() => {
            res.map_err(|e| format!("Failed while waiting for Gradle process: {}", e))?
        }
        _ = stop_rx => {
            terminate_child(&mut child, pid).await;
            child
                .wait()
                .await
                .map_err(|e| format!("Failed while waiting for stopped Gradle process: {}", e))?
        }
    };

    let _ = out_handle.await;
    let _ = err_handle.await;

    let was_cancelled = cancelled.load(Ordering::SeqCst);
    let code = status.code();
    let success = !was_cancelled && status.success();

    let _ = app.emit(
        "gradle-exit",
        GradleExitEvent {
            task: trimmed_task,
            code,
            success,
            cancelled: was_cancelled,
        },
    );

    Ok(GradleTaskResult {
        code,
        success,
        cancelled: was_cancelled,
    })
}

#[tauri::command]
pub async fn stop_gradle_task(
    app: AppHandle,
    state: State<'_, GradleState>,
) -> Result<bool, String> {
    let mut guard = state.active.lock().await;
    let Some(run) = guard.as_mut() else {
        return Ok(false);
    };

    run.cancelled.store(true, Ordering::SeqCst);

    #[cfg(windows)]
    if let Some(pid) = run.pid {
        let mut kill_cmd = Command::new("taskkill");
        kill_cmd
            .args(["/F", "/T", "/PID", &pid.to_string()])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        let _ = kill_cmd.status().await;
    }

    if let Some(tx) = run.stop_tx.take() {
        let _ = tx.send(());
    }

    let _ = app.emit(
        "gradle-log",
        GradleLogEvent {
            stream: "system".to_string(),
            line: "Stopping Gradle task...".to_string(),
        },
    );

    Ok(true)
}
