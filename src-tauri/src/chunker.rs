/// Split text into chunks with overlap
pub fn chunk_text(text: &str, chunk_size: usize, chunk_overlap: usize) -> Vec<String> {
    if text.trim().is_empty() {
        return vec![];
    }

    let separators = ["\n\n", "\n", "。", ".", "！", "!", "？", "?", "；", ";", " "];
    split_recursive(text, chunk_size, chunk_overlap, &separators)
}

fn split_recursive(
    text: &str,
    chunk_size: usize,
    chunk_overlap: usize,
    separators: &[&str],
) -> Vec<String> {
    if text.chars().count() <= chunk_size {
        let trimmed = text.trim().to_string();
        if trimmed.is_empty() {
            return vec![];
        }
        return vec![trimmed];
    }

    // Find the best separator
    let sep = separators
        .iter()
        .find(|s| text.contains(**s))
        .copied()
        .unwrap_or(" ");

    let parts: Vec<&str> = text.split(sep).collect();
    let mut chunks = Vec::new();
    let mut current = String::new();

    for part in parts {
        let candidate = if current.is_empty() {
            part.to_string()
        } else {
            format!("{}{}{}", current, sep, part)
        };

        if candidate.chars().count() > chunk_size && !current.is_empty() {
            chunks.push(current.trim().to_string());
            // Overlap: keep the tail of the previous chunk
            let chars: Vec<char> = current.chars().collect();
            let overlap_start = chars.len().saturating_sub(chunk_overlap);
            current = chars[overlap_start..].iter().collect::<String>();
            current = format!("{}{}{}", current, sep, part);
        } else {
            current = candidate;
        }
    }

    if !current.trim().is_empty() {
        chunks.push(current.trim().to_string());
    }

    // Filter empty chunks
    chunks.into_iter().filter(|c| !c.is_empty()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_basic_chunking() {
        let text = "Hello world. This is a test. Another sentence here.";
        let chunks = chunk_text(text, 30, 5);
        assert!(!chunks.is_empty());
    }
}
