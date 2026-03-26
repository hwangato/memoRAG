use reqwest::Client;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResult {
    pub title: String,
    pub url: String,
    pub snippet: String,
}

/// Search the web using DuckDuckGo
pub async fn web_search(query: &str, max_results: usize) -> Result<Vec<SearchResult>, String> {
    let client = Client::new();

    // Use DuckDuckGo HTML lite for search results
    let resp = client
        .get("https://html.duckduckgo.com/html/")
        .query(&[("q", query)])
        .header("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36")
        .timeout(std::time::Duration::from_secs(10))
        .send()
        .await
        .map_err(|e| format!("Search request failed: {}", e))?;

    let html = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read search response: {}", e))?;

    parse_duckduckgo_html(&html, max_results)
}

fn parse_duckduckgo_html(html: &str, max_results: usize) -> Result<Vec<SearchResult>, String> {
    let mut results = Vec::new();

    // Simple regex-like parsing for DuckDuckGo HTML lite results
    // Results are in <a class="result__a" href="...">title</a>
    // Snippets are in <a class="result__snippet" ...>snippet</a>

    let mut pos = 0;
    while results.len() < max_results {
        // Find result link
        let link_marker = "class=\"result__a\"";
        let link_start = match html[pos..].find(link_marker) {
            Some(i) => pos + i,
            None => break,
        };

        // Extract href
        let href_start = match html[..link_start].rfind("href=\"") {
            Some(i) => i + 6,
            None => {
                pos = link_start + link_marker.len();
                continue;
            }
        };
        let href_end = match html[href_start..].find('"') {
            Some(i) => href_start + i,
            None => {
                pos = link_start + link_marker.len();
                continue;
            }
        };
        let url = html[href_start..href_end].to_string();

        // Extract title (text between > and </a>)
        let title_start = match html[link_start..].find('>') {
            Some(i) => link_start + i + 1,
            None => {
                pos = link_start + link_marker.len();
                continue;
            }
        };
        let title_end = match html[title_start..].find("</a>") {
            Some(i) => title_start + i,
            None => {
                pos = link_start + link_marker.len();
                continue;
            }
        };
        let title = strip_html_tags(&html[title_start..title_end]);

        // Find snippet
        let snippet_marker = "class=\"result__snippet\"";
        let snippet = if let Some(snippet_pos) = html[title_end..].find(snippet_marker) {
            let snippet_abs = title_end + snippet_pos;
            if let Some(s_start) = html[snippet_abs..].find('>') {
                let s_abs = snippet_abs + s_start + 1;
                if let Some(s_end) = html[s_abs..].find("</") {
                    strip_html_tags(&html[s_abs..s_abs + s_end])
                } else {
                    String::new()
                }
            } else {
                String::new()
            }
        } else {
            String::new()
        };

        pos = title_end;

        // Skip DuckDuckGo internal links
        if url.starts_with("https://duckduckgo.com") || title.is_empty() {
            continue;
        }

        // Decode URL if needed (DuckDuckGo uses redirect URLs)
        let clean_url = if url.contains("uddg=") {
            url.split("uddg=")
                .nth(1)
                .and_then(|u| urldecode(u).ok())
                .unwrap_or(url.clone())
        } else {
            url
        };

        results.push(SearchResult {
            title: html_entities_decode(&title),
            url: clean_url,
            snippet: html_entities_decode(&snippet),
        });
    }

    Ok(results)
}

fn strip_html_tags(s: &str) -> String {
    let mut result = String::new();
    let mut in_tag = false;
    for c in s.chars() {
        if c == '<' {
            in_tag = true;
        } else if c == '>' {
            in_tag = false;
        } else if !in_tag {
            result.push(c);
        }
    }
    result.trim().to_string()
}

fn html_entities_decode(s: &str) -> String {
    s.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&nbsp;", " ")
}

fn urldecode(s: &str) -> Result<String, String> {
    let mut result = String::new();
    let mut chars = s.chars();
    while let Some(c) = chars.next() {
        if c == '%' {
            let hex: String = chars.by_ref().take(2).collect();
            if let Ok(byte) = u8::from_str_radix(&hex, 16) {
                result.push(byte as char);
            }
        } else if c == '+' {
            result.push(' ');
        } else {
            result.push(c);
        }
    }
    Ok(result)
}
