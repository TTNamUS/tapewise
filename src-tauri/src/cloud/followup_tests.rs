use crate::cloud::followup::clean_followup;

#[test]
fn clean_followup_drops_subject_and_preamble() {
    let reply =
        "Sure, here is the email:\nSubject: Weekly sync\n\nHi team,\n\nThanks for joining.\n";

    assert_eq!(clean_followup(reply), "Hi team,\n\nThanks for joining.");
}

#[test]
fn clean_followup_keeps_a_greeting_that_ends_with_a_colon() {
    assert_eq!(
        clean_followup("Hi team:\nNotes below."),
        "Hi team:\nNotes below."
    );
}

#[test]
fn clean_followup_strips_stray_backticks() {
    assert_eq!(clean_followup("```\nHello\n```"), "Hello");
}
