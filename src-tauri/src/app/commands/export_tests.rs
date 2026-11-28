use super::*;

#[test]
fn writes_allowed_extensions_and_rejects_others() {
    let directory = std::env::temp_dir().join(format!("actavoces-export-{}", std::process::id()));

    fs::create_dir_all(&directory).unwrap();

    let target = directory.join("meeting.SRT");

    write_export_file(&target, "1\n").unwrap();
    assert_eq!(fs::read_to_string(&target).unwrap(), "1\n");
    write_export_file(&directory.join("meeting.html"), "<p>x</p>").unwrap();
    assert!(write_export_file(&directory.join("meeting.exe"), "x").is_err());
    assert!(write_export_file(&directory.join("meeting"), "x").is_err());
    let _ = fs::remove_dir_all(directory);
}
