use std::fs;
use std::io::Read;
use std::path::Path;

/// Parse a file and extract its text content
pub fn parse_file(path: &Path) -> Result<String, String> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "md" | "markdown" => parse_text(path),
        "txt" => parse_text(path),
        "pdf" => parse_pdf(path),
        "docx" => parse_docx(path),
        "pptx" => parse_pptx(path),
        _ => Err(format!("Unsupported file type: .{}", ext)),
    }
}

/// Detect file type from extension
pub fn detect_file_type(path: &Path) -> String {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "md" | "markdown" => "markdown".to_string(),
        "txt" => "txt".to_string(),
        "pdf" => "pdf".to_string(),
        "docx" => "docx".to_string(),
        "pptx" => "pptx".to_string(),
        "png" | "jpg" | "jpeg" => "image".to_string(),
        _ => "unknown".to_string(),
    }
}

fn parse_text(path: &Path) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| format!("Failed to read file: {}", e))
}

fn parse_pdf(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|e| format!("Failed to read PDF: {}", e))?;
    pdf_extract::extract_text_from_mem(&bytes)
        .map_err(|e| format!("Failed to extract PDF text: {}", e))
}

fn parse_docx(path: &Path) -> Result<String, String> {
    let file =
        fs::File::open(path).map_err(|e| format!("Failed to open DOCX: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Failed to read DOCX zip: {}", e))?;

    // Read word/document.xml
    let mut xml_content = String::new();
    if let Ok(mut file) = archive.by_name("word/document.xml") {
        file.read_to_string(&mut xml_content)
            .map_err(|e| format!("Failed to read document.xml: {}", e))?;
    } else {
        return Err("No document.xml found in DOCX".to_string());
    }

    Ok(extract_text_from_xml(&xml_content))
}

fn parse_pptx(path: &Path) -> Result<String, String> {
    let file =
        fs::File::open(path).map_err(|e| format!("Failed to open PPTX: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Failed to read PPTX zip: {}", e))?;

    let mut all_text = Vec::new();

    // Read all slide files
    let slide_names: Vec<String> = (0..archive.len())
        .filter_map(|i| {
            let file = archive.by_index(i).ok()?;
            let name = file.name().to_string();
            if name.starts_with("ppt/slides/slide") && name.ends_with(".xml") {
                Some(name)
            } else {
                None
            }
        })
        .collect();

    let mut sorted_names = slide_names;
    sorted_names.sort();

    for name in &sorted_names {
        let mut xml_content = String::new();
        if let Ok(mut file) = archive.by_name(name) {
            if file.read_to_string(&mut xml_content).is_ok() {
                let text = extract_text_from_xml(&xml_content);
                if !text.is_empty() {
                    all_text.push(text);
                }
            }
        }
    }

    if all_text.is_empty() {
        return Err("No text found in PPTX".to_string());
    }

    Ok(all_text.join("\n\n---\n\n"))
}

/// Extract plain text from XML by stripping all tags
fn extract_text_from_xml(xml: &str) -> String {
    let mut reader = quick_xml::Reader::from_str(xml);
    let mut text_parts = Vec::new();
    let mut buf = Vec::new();
    let mut in_text = false;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(quick_xml::events::Event::Start(ref e)) | Ok(quick_xml::events::Event::Empty(ref e)) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_string();
                // w:t for docx, a:t for pptx
                if name == "w:t" || name == "a:t" {
                    in_text = true;
                }
                // Paragraph breaks
                if name == "w:p" || name == "a:p" {
                    if !text_parts.is_empty() {
                        let last = text_parts.last().unwrap_or(&String::new()).clone();
                        if !last.is_empty() && last != "\n" {
                            text_parts.push("\n".to_string());
                        }
                    }
                }
            }
            Ok(quick_xml::events::Event::Text(ref e)) => {
                if in_text {
                    if let Ok(text) = e.unescape() {
                        text_parts.push(text.to_string());
                    }
                }
            }
            Ok(quick_xml::events::Event::End(ref e)) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if name == "w:t" || name == "a:t" {
                    in_text = false;
                }
            }
            Ok(quick_xml::events::Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
        buf.clear();
    }

    text_parts.join("").trim().to_string()
}
