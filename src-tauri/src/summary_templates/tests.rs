use super::*;

#[test]
fn lists_general_first_then_built_ins_with_unique_ids() {
    let templates = list_templates();

    assert_eq!(templates[0].id, GENERAL_TEMPLATE_ID);
    assert_eq!(templates.len(), 6);

    let mut ids: Vec<&str> = templates
        .iter()
        .map(|template| template.id.as_str())
        .collect();

    ids.sort_unstable();
    ids.dedup();
    assert_eq!(ids.len(), 6);
}

#[test]
fn resolves_built_in_prompts_and_falls_back_to_general() {
    assert!(resolve_prompt("standup", "mine").contains("standup"));
    assert_eq!(resolve_prompt("general", "mine"), "mine");
    assert_eq!(resolve_prompt("", "mine"), "mine");
    assert_eq!(resolve_prompt("deleted-template", "mine"), "mine");
}

#[test]
fn knows_only_listed_templates() {
    assert!(is_known_template("general"));
    assert!(is_known_template("interview"));
    assert!(!is_known_template("nope"));
}
