use std::fs;
use std::path::PathBuf;

use super::{migrate_directory, rename_files, RENAMED_DATABASE_FILES};

fn workspace(name: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!("tapewise-legacy-{name}-{}", std::process::id()));

    let _ = fs::remove_dir_all(&path);
    fs::create_dir_all(&path).expect("workspace");

    path
}

fn write(path: &std::path::Path, content: &str) {
    fs::create_dir_all(path.parent().expect("parent")).expect("parent folder");
    fs::write(path, content).expect("file");
}

#[test]
fn moves_the_whole_folder_when_the_new_one_does_not_exist() {
    let root = workspace("whole");
    let legacy = root.join("old");
    let current = root.join("nested").join("new");

    write(&legacy.join("actavoces.sqlite"), "db");
    write(&legacy.join("logs").join("a.jsonl"), "log");

    assert!(migrate_directory(&legacy, &current).expect("migrate"));
    assert!(!legacy.exists());
    assert_eq!(
        fs::read_to_string(current.join("actavoces.sqlite")).expect("db"),
        "db"
    );
    assert!(current.join("logs").join("a.jsonl").is_file());

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn does_nothing_when_there_is_no_old_folder() {
    let root = workspace("none");

    assert!(!migrate_directory(&root.join("old"), &root.join("new")).expect("migrate"));
    assert!(!root.join("new").exists());

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn merges_into_an_existing_folder_without_overwriting() {
    let root = workspace("merge");
    let legacy = root.join("old");
    let current = root.join("new");

    write(&legacy.join("kept.txt"), "from old");
    write(&legacy.join("moved.txt"), "from old");
    write(&current.join("kept.txt"), "from new");

    assert!(migrate_directory(&legacy, &current).expect("migrate"));
    assert_eq!(
        fs::read_to_string(current.join("kept.txt")).expect("kept"),
        "from new"
    );
    assert_eq!(
        fs::read_to_string(current.join("moved.txt")).expect("moved"),
        "from old"
    );
    assert!(legacy.join("kept.txt").is_file());

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn removes_the_old_folder_once_it_is_empty() {
    let root = workspace("empty");
    let legacy = root.join("old");
    let current = root.join("new");

    write(&legacy.join("a.txt"), "a");
    write(&current.join("b.txt"), "b");

    migrate_directory(&legacy, &current).expect("migrate");

    assert!(!legacy.exists());

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn renames_the_database_and_its_side_files() {
    let root = workspace("database");

    write(&root.join("actavoces.sqlite"), "main");
    write(&root.join("actavoces.sqlite-wal"), "wal");
    write(&root.join("actavoces.sqlite-shm"), "shm");

    assert!(rename_files(&root, &RENAMED_DATABASE_FILES).expect("rename"));
    assert_eq!(
        fs::read_to_string(root.join("tapewise.sqlite")).expect("main"),
        "main"
    );
    assert!(root.join("tapewise.sqlite-wal").is_file());
    assert!(root.join("tapewise.sqlite-shm").is_file());
    assert!(!root.join("actavoces.sqlite").exists());

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn never_replaces_an_existing_database_file() {
    let root = workspace("keep-database");

    write(&root.join("actavoces.sqlite"), "old");
    write(&root.join("tapewise.sqlite"), "new");

    assert!(!rename_files(&root, &RENAMED_DATABASE_FILES).expect("rename"));
    assert_eq!(
        fs::read_to_string(root.join("tapewise.sqlite")).expect("new"),
        "new"
    );
    assert!(root.join("actavoces.sqlite").is_file());

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn a_missing_folder_is_not_an_error_for_renames() {
    let root = workspace("missing");

    assert!(!rename_files(&root.join("logs"), &RENAMED_DATABASE_FILES).expect("rename"));

    let _ = fs::remove_dir_all(&root);
}
