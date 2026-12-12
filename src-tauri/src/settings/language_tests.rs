use super::language::OutputLanguage;

#[test]
fn vietnamese_is_the_default_and_keeps_english_keywords() {
    assert_eq!(OutputLanguage::default(), OutputLanguage::Vietnamese);

    let instruction = OutputLanguage::Vietnamese.instruction();

    assert!(instruction.contains("in Vietnamese"));
    assert!(instruction.contains("keywords"));
    assert!(OutputLanguage::Vietnamese
        .summary_instruction()
        .contains("section headings in English"));
}

#[test]
fn english_asks_for_english_even_for_foreign_conversations() {
    let instruction = OutputLanguage::English.instruction();

    assert!(instruction.contains("in English"));
    assert!(!instruction.contains("Vietnamese"));
    assert!(OutputLanguage::English
        .summary_instruction()
        .starts_with(instruction));
}

#[test]
fn the_language_is_stored_as_a_short_code() {
    assert_eq!(
        serde_json::to_string(&OutputLanguage::Vietnamese).unwrap(),
        "\"vi\""
    );
    assert_eq!(
        serde_json::from_str::<OutputLanguage>("\"en\"").unwrap(),
        OutputLanguage::English
    );
    assert!(serde_json::from_str::<OutputLanguage>("\"fr\"").is_err());
}
