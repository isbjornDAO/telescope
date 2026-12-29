//! Search, filtering, ranking and map projection.

use crate::data::STORIES;
use crate::Story;

/// Map size the page draws at (equirectangular, longitude -170..190, latitude 84..-58).
pub const MAP_W: f64 = 1000.0;
pub const MAP_H: f64 = 394.0;

pub fn project(lon: f64, lat: f64) -> (f64, f64) {
    let lon = if lon < -170.0 { lon + 360.0 } else { lon };
    ((lon + 170.0) / 360.0 * MAP_W, (84.0 - lat) / 142.0 * MAP_H)
}

fn words(s: &str) -> Vec<String> {
    s.to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .map(str::to_string)
        .collect()
}

/// How well one query word fits a field: whole word 3, word start 2, inside a word 1.
fn fit(word: &str, field: &[String]) -> u32 {
    let mut best = 0;
    for f in field {
        let s = if f == word {
            3
        } else if f.starts_with(word) {
            2
        } else if word.len() >= 3 && f.contains(word) {
            1
        } else {
            0
        };
        best = best.max(s);
    }
    best
}

/// Score a story against the query words. None if any word is missing.
pub fn score(s: &Story, q: &[String]) -> Option<u32> {
    if q.is_empty() {
        return Some(0);
    }
    // Field weights: name and headline matter most, then place and section.
    let fields: [(Vec<String>, u32); 6] = [
        (words(s.by), 6),
        (words(s.head), 5),
        (words(s.place), 4),
        (words(s.cat), 3),
        (words(&format!("{} {}", s.num, s.unit)), 2),
        (words(&format!("{} {}", s.dek, s.body.join(" "))), 1),
    ];
    let mut total = 0;
    for w in q {
        let best = fields.iter().map(|(f, wt)| fit(w, f) * wt).max().unwrap_or(0);
        if best == 0 {
            return None;
        }
        total += best;
    }
    Some(total)
}

/// Stories matching `q` within section `cat` ("All" or empty for every section),
/// best match first; issue order when there is no query.
pub fn search(q: &str, cat: &str) -> Vec<(&'static Story, u32)> {
    let q = words(q);
    let mut out: Vec<(&Story, u32)> = STORIES
        .iter()
        .filter(|s| cat.is_empty() || cat == "All" || s.cat == cat)
        .filter_map(|s| score(s, &q).map(|n| (s, n)))
        .collect();
    out.sort_by(|a, b| b.1.cmp(&a.1)); // stable: ties keep issue order
    out
}

fn esc(s: &str, out: &mut String) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}

fn field(out: &mut String, k: &str, v: &str) {
    esc(k, out);
    out.push(':');
    esc(v, out);
    out.push(',');
}

pub fn story_json(s: &Story, score: u32, out: &mut String) {
    out.push('{');
    for (k, v) in [
        ("id", s.id), ("art", s.art), ("cat", s.cat), ("head", s.head), ("dek", s.dek),
        ("num", s.num), ("unit", s.unit), ("place", s.place), ("stage", s.stage),
        ("by", s.by), ("when", s.when), ("src", s.src),
    ] {
        field(out, k, v);
    }
    for (k, v) in [("url", s.url), ("site", s.site)] {
        if let Some(v) = v {
            field(out, k, v);
        }
    }
    out.push_str("\"body\":[");
    for (i, p) in s.body.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        esc(p, out);
    }
    out.push_str("],");
    if let Some((lon, lat)) = s.pos {
        let (x, y) = project(lon, lat);
        out.push_str(&format!("\"x\":{:.1},\"y\":{:.1},", x, y));
    }
    out.push_str(&format!("\"home\":{},\"score\":{}}}", s.home, score));
}

/// The whole answer the page and the API use.
pub fn query_json(q: &str, cat: &str, engine: &str) -> String {
    let hits = search(q, cat);
    let mut out = String::with_capacity(8192);
    out.push('{');
    field(&mut out, "engine", engine);
    out.push_str(&format!("\"total\":{},\"count\":{},\"items\":[", STORIES.len(), hits.len()));
    for (i, (s, n)) in hits.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        story_json(s, *n, &mut out);
    }
    out.push_str("]}");
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_query_keeps_issue_order() {
        let all = search("", "All");
        assert_eq!(all.len(), STORIES.len());
        assert_eq!(all[0].0.id, "ember");
    }

    #[test]
    fn sections_filter() {
        let oceans = search("", "Oceans");
        assert!(oceans.iter().all(|(s, _)| s.cat == "Oceans"));
        assert_eq!(oceans.len(), 3);
    }

    #[test]
    fn name_beats_body_text() {
        let r = search("solar", "All");
        assert_eq!(r[0].0.id, "ocf"); // "solar" is in its headline
        assert!(r.iter().any(|(s, _)| s.id == "ember")); // only in the dek
    }

    #[test]
    fn every_word_must_match() {
        assert!(search("coral zzz", "All").is_empty());
        assert_eq!(search("new zealand", "All")[0].0.id, "moana");
    }

    #[test]
    fn prefix_and_case() {
        assert_eq!(search("RAINF", "All")[0].0.id, "rfcx");
    }

    #[test]
    fn projection_bounds() {
        for s in STORIES {
            if let Some((lon, lat)) = s.pos {
                let (x, y) = project(lon, lat);
                assert!((0.0..=MAP_W).contains(&x) && (0.0..=MAP_H).contains(&y), "{}", s.id);
            }
        }
    }

    #[test]
    fn json_escapes() {
        let j = query_json("", "All", "test");
        assert!(j.starts_with("{\"engine\":\"test\""));
        assert!(j.contains("\"id\":\"pypsa\""));
        assert!(!j.contains('\n'));
    }

    #[test]
    fn every_story_has_a_body() {
        for s in STORIES {
            assert!(!s.body.is_empty(), "{} has no story text", s.id);
        }
    }

    #[test]
    fn body_text_is_searchable() {
        assert_eq!(search("zebratech", "All")[0].0.id, "moana");
    }

    #[test]
    fn every_story_has_a_source() {
        for s in STORIES.iter().filter(|s| !s.home) {
            assert!(s.url.is_some(), "{} has no source link", s.id);
        }
    }
}
