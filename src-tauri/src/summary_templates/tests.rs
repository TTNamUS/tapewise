use super::*;

fn repository(name: &str) -> AppRepository {
    let path = std::env::temp_dir().join(format!(
        "tapewise-templates-{name}-{}.db",
        std::process::id()
    ));
    let _ = std::fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn input(id: Option<&str>, name: &str, prompt: &str) -> SummaryTemplateInput {
    SummaryTemplateInput {
        id: id.map(str::to_owned),
        name: name.to_owned(),
        description: " desc ".to_owned(),
        prompt: prompt.to_owned(),
    }
}

#[test]
fn lists_general_then_built_ins_then_custom_templates() {
    let mut repository = repository("list");
    let custom = validated_template(&input(None, "Retro", "Summarize the retro.")).unwrap();

    repository.upsert_custom_template(&custom).unwrap();

    let templates = list_templates(&repository, "my prompt").unwrap();

    assert_eq!(templates[0].id, GENERAL_TEMPLATE_ID);
    assert_eq!(templates[0].prompt, "my prompt");
    assert_eq!(templates.len(), BUILT_IN.len() + 2);
    assert!(!templates[BUILT_IN.len() + 1].built_in);
    assert!(templates[0].is_default);
}

#[test]
fn recording_prompt_prefers_own_template_then_default_then_general() {
    let mut repository = repository("resolve");
    let custom = validated_template(&input(None, "Retro", "Retro prompt")).unwrap();

    repository.upsert_custom_template(&custom).unwrap();

    assert_eq!(
        prompt_for_recording(&repository, "r1", "general"),
        "general"
    );

    repository.set_default_template_id(&custom.id).unwrap();
    assert_eq!(
        prompt_for_recording(&repository, "r1", "general"),
        "Retro prompt"
    );

    repository.set_summary_template("r1", "standup").unwrap();
    assert!(prompt_for_recording(&repository, "r1", "general").contains("standup"));
}

#[test]
fn deleting_the_default_template_resets_to_general_and_unknown_ids_fall_back() {
    let mut repository = repository("delete");
    let custom = validated_template(&input(None, "Retro", "Retro prompt")).unwrap();

    repository.upsert_custom_template(&custom).unwrap();
    repository.set_default_template_id(&custom.id).unwrap();
    repository.set_summary_template("r1", &custom.id).unwrap();
    repository.delete_custom_template(&custom.id).unwrap();

    assert_eq!(
        repository.default_template_id().unwrap(),
        GENERAL_TEMPLATE_ID
    );
    assert_eq!(
        prompt_for_recording(&repository, "r1", "general"),
        "general"
    );
    assert!(!is_known_template(&repository, &custom.id).unwrap());
    assert!(is_known_template(&repository, "interview").unwrap());
}

#[test]
fn validation_trims_limits_and_protects_built_ins() {
    let created = validated_template(&input(None, "  Retro  ", "  Body ")).unwrap();

    assert!(created.id.starts_with("custom-"));
    assert_eq!(created.name, "Retro");
    assert_eq!(created.description, "desc");
    assert_eq!(created.prompt, "Body");
    assert!(validated_template(&input(None, "  ", "Body")).is_err());
    assert!(validated_template(&input(None, "Name", " ")).is_err());
    assert!(validated_template(&input(Some("general"), "Name", "Body")).is_err());
    assert!(validated_template(&input(Some("nope"), "Name", "Body")).is_err());
    assert_eq!(
        validated_template(&input(Some("standup"), "Name", "Body"))
            .unwrap()
            .id,
        "standup"
    );
    assert!(validated_template(&input(Some("custom-1"), "Name", "Body")).is_ok());
}

#[test]
fn editing_a_built_in_overrides_it_and_deleting_the_override_resets_it() {
    let mut repository = repository("override");
    let edited = validated_template(&input(Some("standup"), "Daily", "My standup prompt")).unwrap();

    repository.upsert_custom_template(&edited).unwrap();
    repository.set_default_template_id("standup").unwrap();

    let templates = list_templates(&repository, "g").unwrap();
    let standup = templates.iter().find(|item| item.id == "standup").unwrap();

    assert!(standup.built_in && standup.modified);
    assert_eq!(standup.name, "Daily");
    assert_eq!(templates.len(), BUILT_IN.len() + 1);
    assert_eq!(
        prompt_for_template(&repository, "standup", "g"),
        "My standup prompt"
    );

    repository.delete_custom_template("standup").unwrap();

    let reset = list_templates(&repository, "g").unwrap();
    let standup = reset.iter().find(|item| item.id == "standup").unwrap();

    assert!(!standup.modified);
    assert_eq!(standup.name, "Standup");
    assert_eq!(repository.default_template_id().unwrap(), "standup");
}

#[test]
fn local_date_time_formats_a_unix_timestamp() {
    let repository = repository("local-time");
    let (date, time) = repository.local_date_time(1_700_000_000).unwrap();

    assert_eq!(date.len(), 10);
    assert_eq!(&date[4..5], "-");
    assert_eq!(time.len(), 5);
    assert_eq!(&time[2..3], ":");
}

#[test]
fn every_built_in_template_is_unique_and_within_the_limits() {
    let mut ids: Vec<&str> = BUILT_IN.iter().map(|template| template.id).collect();

    ids.sort_unstable();
    ids.dedup();

    assert_eq!(ids.len(), BUILT_IN.len());

    for template in &BUILT_IN {
        assert!(
            !template.id.starts_with(CUSTOM_ID_PREFIX),
            "{}",
            template.id
        );
        assert!(template.prompt.len() <= PROMPT_LIMIT, "{}", template.id);
        assert!(
            template.name.chars().count() <= NAME_LIMIT,
            "{}",
            template.id
        );
        assert!(
            template.description.chars().count() <= DESCRIPTION_LIMIT,
            "{}",
            template.id
        );
    }
}
