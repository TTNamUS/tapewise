use super::placeholders::{duration_label, fill_placeholders, PromptContext};

fn context() -> PromptContext {
    PromptContext {
        title: "Weekly sync".to_owned(),
        date: "2026-11-28".to_owned(),
        time: "14:05".to_owned(),
        duration: "42 min".to_owned(),
        speakers: "Alex, Priya".to_owned(),
    }
}

#[test]
fn replaces_known_placeholders_ignoring_case_and_spaces() {
    let filled = fill_placeholders(
        "Meeting {{title}} on {{ Date }} at {{TIME}} ({{duration}}) with {{speakers}}.",
        &context(),
    );

    assert_eq!(
        filled,
        "Meeting Weekly sync on 2026-11-28 at 14:05 (42 min) with Alex, Priya."
    );
}

#[test]
fn leaves_unknown_and_unclosed_placeholders_untouched() {
    let filled = fill_placeholders("Hi {{who}}, {{title}} {{ oops", &context());

    assert_eq!(filled, "Hi {{who}}, Weekly sync {{ oops");
}

#[test]
fn handles_prompts_without_placeholders_and_unicode() {
    assert_eq!(
        fill_placeholders("Tóm tắt cuộc họp", &context()),
        "Tóm tắt cuộc họp"
    );
    assert_eq!(
        fill_placeholders("{{title}} — họp", &context()),
        "Weekly sync — họp"
    );
}

#[test]
fn labels_durations_in_minutes_or_hours() {
    assert_eq!(duration_label(20), "1 min");
    assert_eq!(duration_label(42 * 60), "42 min");
    assert_eq!(duration_label(65 * 60), "1h 05m");
}
