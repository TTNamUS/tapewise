use super::*;
use crate::summary_templates::prompt_for_recording;

fn repository(name: &str) -> AppRepository {
    let path = std::env::temp_dir().join(format!(
        "actavoces-organization-{name}-{}.db",
        std::process::id()
    ));
    let _ = std::fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn add_recording(repository: &AppRepository, id: &str) {
    repository
        .connection
        .execute(
            "INSERT INTO recordings (id, title, started_at, status, artifact_directory)
             VALUES (?1, 'Title', '1', 'complete', '/nowhere')",
            [id],
        )
        .expect("insert recording");
}

fn input(id: Option<&str>, name: &str, template: &str) -> FolderInput {
    FolderInput {
        id: id.map(str::to_owned),
        name: name.to_owned(),
        default_template_id: template.to_owned(),
    }
}

fn save(repository: &mut AppRepository, name: &str, template: &str) -> FolderRow {
    let existing = repository.folders().unwrap();
    let folder = validated_folder(&input(None, name, template), &existing).unwrap();

    repository.upsert_folder(&folder).unwrap();

    folder
}

#[test]
fn folder_validation_trims_and_rejects_duplicates_and_unknown_ids() {
    let mut repository = repository("validate");
    let clients = save(&mut repository, "  Clients ", "");
    let existing = repository.folders().unwrap();

    assert_eq!(clients.name, "Clients");
    assert!(clients.id.starts_with("folder-"));
    assert!(validated_folder(&input(None, "   ", ""), &existing).is_err());
    assert!(validated_folder(&input(None, "clients", ""), &existing).is_err());
    assert!(validated_folder(&input(Some("nope"), "X", ""), &existing).is_err());
    assert!(validated_folder(&input(Some(&clients.id), "Clients", "standup"), &existing).is_ok());
    assert!(validated_folder(&input(None, &"x".repeat(41), ""), &existing).is_err());
}

#[test]
fn tags_are_trimmed_deduplicated_and_limited() {
    let tags = ["  #Budget ", "budget", "", "Q4"].map(str::to_owned);

    assert_eq!(normalized_tags(&tags).unwrap(), vec!["Budget", "Q4"]);
    assert!(normalized_tags(&["x".repeat(31)]).is_err());
    assert!(normalized_tags(&(0..13).map(|i| format!("t{i}")).collect::<Vec<_>>()).is_err());
}

#[test]
fn load_reports_folder_counts_and_assignments_of_existing_recordings() {
    let mut repository = repository("load");

    add_recording(&repository, "a");
    add_recording(&repository, "b");

    let clients = save(&mut repository, "Clients", "");
    let internal = save(&mut repository, "Internal", "");

    repository
        .set_recording_folder("a", Some(&clients.id))
        .unwrap();
    repository
        .set_recording_folder("b", Some(&clients.id))
        .unwrap();
    repository
        .set_recording_tags("b", &["urgent".to_owned(), "Budget".to_owned()])
        .unwrap();
    repository
        .set_recording_tags("ghost", &["x".to_owned()])
        .unwrap();

    let organization = load(&repository).unwrap();
    let counts: Vec<_> = organization
        .folders
        .iter()
        .map(|folder| (folder.name.as_str(), folder.recording_count))
        .collect();

    assert_eq!(counts, vec![("Clients", 2), ("Internal", 0)]);
    assert_eq!(organization.recordings.len(), 2);
    assert_eq!(organization.recordings[1].tags, vec!["Budget", "urgent"]);

    repository.set_recording_folder("a", None).unwrap();
    repository
        .set_recording_folder("b", Some(&internal.id))
        .unwrap();

    let organization = load(&repository).unwrap();

    assert_eq!(organization.folders[0].recording_count, 0);
    assert_eq!(organization.folders[1].recording_count, 1);
}

#[test]
fn deleting_a_folder_unfiles_its_recordings() {
    let mut repository = repository("delete");

    add_recording(&repository, "a");

    let clients = save(&mut repository, "Clients", "");

    repository
        .set_recording_folder("a", Some(&clients.id))
        .unwrap();
    repository.delete_folder(&clients.id).unwrap();

    let organization = load(&repository).unwrap();

    assert!(organization.folders.is_empty());
    assert!(organization.recordings.is_empty());
}

#[test]
fn folder_template_sits_between_own_template_and_the_default() {
    let mut repository = repository("template");

    add_recording(&repository, "a");

    let sales = save(&mut repository, "Sales", "sales-call");

    assert!(!prompt_for_recording(&repository, "a", "general").contains("sales call"));

    repository
        .set_recording_folder("a", Some(&sales.id))
        .unwrap();
    assert!(prompt_for_recording(&repository, "a", "general").contains("sales call"));

    repository.set_summary_template("a", "standup").unwrap();
    assert!(prompt_for_recording(&repository, "a", "general").contains("standup"));
}

#[test]
fn deleting_a_custom_template_clears_it_from_folders() {
    let mut repository = repository("clear-template");
    let custom = crate::storage::repository::CustomTemplate {
        id: "custom-1".to_owned(),
        name: "Retro".to_owned(),
        description: String::new(),
        prompt: "Retro prompt".to_owned(),
    };

    repository.upsert_custom_template(&custom).unwrap();
    save(&mut repository, "Team", "custom-1");
    repository.delete_custom_template("custom-1").unwrap();

    assert_eq!(repository.folders().unwrap()[0].default_template_id, "");
}
