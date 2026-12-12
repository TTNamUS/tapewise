use std::fs;
use std::path::PathBuf;

use crate::cloud::extra_summary::{clean_markdown, delete, list, store, ExtraSummary};

fn scratch(name: &str) -> PathBuf {
    let directory = std::env::temp_dir().join(format!(
        "tapewise-extra-summary-{name}-{}",
        std::process::id()
    ));

    let _ = fs::remove_dir_all(&directory);
    fs::create_dir_all(&directory).expect("scratch directory");

    directory
}

fn summary(template_id: &str, created_at: &str) -> ExtraSummary {
    ExtraSummary {
        template_id: template_id.to_owned(),
        template_name: format!("Name of {template_id}"),
        markdown: format!("## {template_id}\n\n- point"),
        created_at: created_at.to_owned(),
    }
}

#[test]
fn clean_markdown_strips_one_wrapping_fence_only() {
    assert_eq!(clean_markdown("  ## A\n\n- b  "), "## A\n\n- b");
    assert_eq!(clean_markdown("```markdown\n## A\n- b\n```"), "## A\n- b");
    assert_eq!(clean_markdown("```\n## A\n```\n"), "## A");
    assert_eq!(
        clean_markdown("## A\n\n```\ncode\n```\n\nafter"),
        "## A\n\n```\ncode\n```\n\nafter"
    );
}

#[test]
fn saved_summaries_list_oldest_first_and_can_be_deleted() {
    let directory = scratch("list");

    assert!(list(&directory).is_empty());

    for (id, created) in [
        ("qa-faq", "300"),
        ("action-items", "100"),
        ("custom-x", "200"),
    ] {
        store(&directory, &summary(id, created)).expect("save");
    }
    let ids: Vec<String> = list(&directory)
        .into_iter()
        .map(|item| item.template_id)
        .collect();

    assert_eq!(ids, ["action-items", "custom-x", "qa-faq"]);

    delete(&directory, "custom-x").expect("delete");
    delete(&directory, "custom-x").expect("deleting twice is fine");

    assert_eq!(list(&directory).len(), 2);
    let _ = fs::remove_dir_all(directory);
}

#[test]
fn saving_again_replaces_the_summary_of_the_same_template() {
    let directory = scratch("replace");
    let mut updated = summary("action-items", "500");

    updated.markdown = "new text".to_owned();
    store(&directory, &summary("action-items", "100")).expect("first");
    store(&directory, &updated).expect("second");

    let items = list(&directory);

    assert_eq!(items.len(), 1);
    assert_eq!(items[0].markdown, "new text");
    let _ = fs::remove_dir_all(directory);
}

#[test]
fn unsafe_template_ids_never_touch_the_file_system() {
    let directory = scratch("unsafe");

    for id in ["", "../escape", "a/b", "a\\b", "with space"] {
        assert!(store(&directory, &summary(id, "1")).is_err(), "{id}");
        assert!(delete(&directory, id).is_err(), "{id}");
    }
    assert!(list(&directory).is_empty());
    let _ = fs::remove_dir_all(directory);
}

#[test]
fn corrupt_files_are_skipped() {
    let directory = scratch("corrupt");

    store(&directory, &summary("qa-faq", "1")).expect("save");
    fs::write(directory.join("summaries").join("broken.json"), "{ nope").expect("write");

    assert_eq!(list(&directory).len(), 1);
    let _ = fs::remove_dir_all(directory);
}
