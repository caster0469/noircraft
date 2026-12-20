mod extensions;
mod fs_ops;
mod gradle;
mod jdk;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(gradle::GradleState::default())
        .invoke_handler(tauri::generate_handler![
            extensions::list_target_extensions,
            extensions::get_default_projects_dir,
            extensions::create_mod_project,
            jdk::detect_jdk,
            jdk::install_jdk,
            gradle::run_gradle_task,
            gradle::stop_gradle_task,
            fs_ops::read_dir_tree,
            fs_ops::read_file,
            fs_ops::write_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running NoirCraft");
}
