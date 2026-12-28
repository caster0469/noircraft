mod extensions;
mod fs_ops;
mod git;
mod github;
mod gradle;
mod jdk;
mod mod_elements;
mod model_assets;
mod projectile_codegen;
mod projectiles;
mod recipes;
mod screen_codegen;
mod screens;
mod updater;
mod watcher;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(gradle::GradleState::default())
        .manage(watcher::WatcherState::default())
        .manage(github::GitHubAuthState::default())
        .setup(|app| {
            github::init_token_store(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            extensions::list_target_extensions,
            extensions::fetch_extension_registry,
            extensions::install_extension_from_zip,
            extensions::install_extension_from_url,
            extensions::uninstall_extension,
            extensions::get_default_projects_dir,
            extensions::create_mod_project,
            jdk::detect_jdk,
            jdk::install_jdk,
            gradle::run_gradle_task,
            gradle::stop_gradle_task,
            watcher::start_project_watcher,
            watcher::stop_project_watcher,
            fs_ops::read_dir_tree,
            fs_ops::read_file,
            fs_ops::write_file,
            mod_elements::list_mod_elements,
            mod_elements::upsert_mod_item,
            mod_elements::upsert_mod_block,
            mod_elements::delete_mod_element,
            model_assets::read_binary_png_data_url,
            model_assets::load_obj_asset_bundle,
            model_assets::inspect_model_textures,
            recipes::list_mod_recipes,
            recipes::upsert_mod_recipe,
            recipes::delete_mod_recipe,
            screens::list_mod_screens,
            screens::upsert_mod_screen,
            screens::delete_mod_screen,
            projectiles::list_mod_projectiles,
            projectiles::upsert_mod_projectile,
            projectiles::delete_mod_projectile,
            git::git_status,
            git::git_branches,
            git::git_checkout,
            git::git_diff,
            git::git_stage,
            git::git_unstage,
            git::git_commit,
            git::git_pull,
            git::git_push,
            git::git_init_repo,
            github::github_list_prs,
            github::github_create_pr,
            github::github_get_pr_diff,
            github::github_start_device_auth,
            github::github_poll_device_auth,
            github::github_cancel_device_auth,
            github::github_get_user,
            github::github_login_with_token,
            github::github_logout,
            github::github_open_url,
            github::github_list_repos,
            github::github_clone_repo,
            github::github_create_repo,
            updater::is_auto_update_supported,
        ])
        .run(tauri::generate_context!())
        .expect("error while running NoirCraft");
}
