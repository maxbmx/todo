#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_http::init());

    // Desktop: skrót globalny i folder na dysku (dostęp tylko do folderu wybranego w oknie dialogowym,
    // zapamiętany między uruchomieniami).
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_persisted_scope::init());

    builder
        .run(tauri::generate_context!())
        .expect("błąd uruchamiania aplikacji Todo");
}
