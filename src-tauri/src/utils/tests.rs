use std::fs;

use super::app_directory_in;

fn home(name: &str) -> std::path::PathBuf {
    let path = std::env::temp_dir().join(format!("tapewise-home-{name}-{}", std::process::id()));

    let _ = fs::remove_dir_all(&path);
    fs::create_dir_all(&path).expect("home");

    path
}

#[test]
fn new_installs_use_the_tapewise_folder() {
    let home = home("fresh");

    assert_eq!(app_directory_in(&home), home.join("tapewise"));

    let _ = fs::remove_dir_all(&home);
}

#[test]
fn existing_actavoces_folder_is_kept() {
    let home = home("legacy");

    fs::create_dir_all(home.join("actavoces").join("records")).expect("legacy folder");

    assert_eq!(app_directory_in(&home), home.join("actavoces"));

    let _ = fs::remove_dir_all(&home);
}
