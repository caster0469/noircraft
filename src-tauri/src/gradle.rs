use serde::Serialize;
use std::path::PathBuf;
use std::process::Stdio;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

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
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GradleTaskResult {
    pub code: Option<i32>,
    pub success: bool,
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

fn resolve_gradle_program(project_path: &PathBuf) -> String {
    #[cfg(windows)]
    let wrapper = project_path.join("gradlew.bat");
    #[cfg(not(windows))]
    let wrapper = project_path.join("gradlew");

    if wrapper.is_file() {
        wrapper.to_string_lossy().to_string()
    } else {
        "gradle".to_string()
    }
}

#[tauri::command]
pub async fn run_gradle_task(
    app: AppHandle,
    project_dir: String,
    task: String,
    java_home: Option<String>,
) -> Result<GradleTaskResult, String> {
    validate_gradle_task(&task)?;

    let project_path = PathBuf::from(project_dir.trim());
    if !project_path.is_dir() {
        return Err(format!("Project directory does not exist: {}", project_dir));
    }

    let program = resolve_gradle_program(&project_path);
    let _ = app.emit(
        "gradle-log",
        GradleLogEvent {
            stream: "system".to_string(),
            line: format!("> {} {}", program, task.trim()),
        },
    );

    let mut cmd = Command::new(&program);
    cmd.arg(task.trim())
        .arg("--console=plain")
        .current_dir(&project_path)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(home) = java_home {
        let trimmed_home = home.trim();
        if !trimmed_home.is_empty() {
            cmd.env("JAVA_HOME", trimmed_home);
        }
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start Gradle ({}): {}", program, e))?;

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

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Failed while waiting for Gradle process: {}", e))?;

    let _ = out_handle.await;
    let _ = err_handle.await;

    let code = status.code();
    let success = status.success();

    let _ = app.emit(
        "gradle-exit",
        GradleExitEvent {
            task: task.trim().to_string(),
            code,
            success,
        },
    );

    Ok(GradleTaskResult { code, success })
}
