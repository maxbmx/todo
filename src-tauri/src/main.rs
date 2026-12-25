// Bez okna konsoli na Windows w wersji release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    todo_app_lib::run()
}
