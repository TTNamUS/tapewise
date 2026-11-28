use super::*;
use crate::storage::repository::{AppRepository, MessageRow};

fn repository(name: &str) -> AppRepository {
    let path =
        std::env::temp_dir().join(format!("actavoces-convo-{name}-{}.db", std::process::id()));
    let _ = std::fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn row(role: &str, content: &str, error: Option<&str>) -> MessageRow {
    MessageRow {
        id: 0,
        role: role.to_owned(),
        content: content.to_owned(),
        sources_json: "[]".to_owned(),
        error: error.map(str::to_owned),
    }
}

#[test]
fn stores_conversations_with_scope_messages_and_sources() {
    let mut repository = repository("store");
    let scope = AskScope {
        folder_ids: vec!["f1".to_owned()],
        tags: vec!["budget".to_owned()],
        ..AskScope::default()
    };
    let id = new_conversation_id();

    repository
        .create_conversation(&id, &serde_json::to_string(&scope).unwrap())
        .unwrap();
    repository
        .set_conversation_title(&id, "Budget talk")
        .unwrap();
    repository
        .add_message(&id, "user", "How much?", "[]", None)
        .unwrap();
    repository
        .add_message(
            &id,
            "assistant",
            "About 5k [S1 1:05]",
            r#"[{"tag":"S1","recordingId":"a","title":"Budget sync"}]"#,
            None,
        )
        .unwrap();

    let info = info_from(repository.conversation(&id).unwrap().unwrap());
    let messages: Vec<_> = repository
        .conversation_messages(&id)
        .unwrap()
        .into_iter()
        .map(message_from)
        .collect();

    assert_eq!(info.title, "Budget talk");
    assert_eq!(info.scope, scope);
    assert_eq!(info.message_count, 2);
    assert_eq!(messages[0].role, "user");
    assert_eq!(messages[1].sources[0].recording_id, "a");
    assert!(repository.conversation("missing").unwrap().is_none());
}

#[test]
fn lists_the_most_recently_used_conversation_first_and_deletes_with_messages() {
    let mut repository = repository("order");
    let (first, second) = ("ask-1", "ask-2");

    repository.create_conversation(first, "{}").unwrap();
    repository.create_conversation(second, "{}").unwrap();
    repository
        .add_message(first, "user", "hello", "[]", None)
        .unwrap();

    let ids = |repository: &AppRepository| -> Vec<String> {
        repository
            .conversations()
            .unwrap()
            .into_iter()
            .map(|row| row.id)
            .collect()
    };

    assert_eq!(ids(&repository), vec![first, second]);

    repository.delete_conversation(first).unwrap();

    assert_eq!(ids(&repository), vec![second]);
    assert!(repository.conversation_messages(first).unwrap().is_empty());
}

#[test]
fn changes_the_scope_of_an_existing_conversation() {
    let mut repository = repository("rescope");

    repository.create_conversation("ask-1", "{}").unwrap();
    repository
        .set_conversation_scope("ask-1", r#"{"recordingIds":["a","b"]}"#)
        .unwrap();

    let info = info_from(repository.conversation("ask-1").unwrap().unwrap());

    assert_eq!(info.scope.recording_ids, vec!["a", "b"]);
    assert_eq!(
        info_from(crate::storage::repository::ConversationRow {
            id: "x".to_owned(),
            title: String::new(),
            scope_json: "not json".to_owned(),
            updated_at: 0,
            message_count: 0,
        })
        .scope,
        AskScope::default()
    );
}

#[test]
fn titles_come_from_the_first_line_of_the_question() {
    assert_eq!(
        title_from_question("  What was decided?\nAnd who owns it?"),
        "What was decided?"
    );
    assert_eq!(
        title_from_question(&"x".repeat(80)),
        format!("{}…", "x".repeat(60))
    );
    assert_eq!(title_from_question("   "), "");
}

#[test]
fn history_keeps_recent_answered_turns_only() {
    let mut rows = vec![
        row("user", "failed question", None),
        row("assistant", "", Some("The AI provider rejected the key")),
    ];

    for index in 0..10 {
        rows.push(row("user", &format!("q{index}"), None));
        rows.push(row("assistant", &format!("a{index}"), None));
    }

    let history = history_from(&rows);

    assert_eq!(history.len(), 8);
    assert_eq!(history[0].content, "q6");
    assert_eq!(history[7].content, "a9");
    assert!(history
        .iter()
        .all(|turn| turn.content != "failed question" || false));
    assert_eq!(history_from(&rows[..2]).len(), 1);
}
