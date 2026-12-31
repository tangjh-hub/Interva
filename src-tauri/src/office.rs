use calamine::{Data, Reader, Xlsx};
use roxmltree::Document;
use std::io::{Cursor, Read};
use zip::ZipArchive;
type Parts = Vec<(String, String)>;
type Pack<'a> = ZipArchive<Cursor<&'a [u8]>>;
const BAD: &str = "文档损坏、加密或格式不受支持";
const LARGE: &str = "Office 内容过大，请拆分后再导入";
fn xml(z: &mut Pack, name: &str) -> Result<String, String> {
    let mut s = String::new();
    z.by_name(name)
        .map_err(|_| BAD)?
        .take(16_777_217)
        .read_to_string(&mut s)
        .map_err(|_| BAD)?;
    if s.len() > 16_777_216 {
        return Err(LARGE.into());
    }
    Ok(s)
}
fn col(mut n: u32) -> String {
    let mut s = String::new();
    loop {
        s.insert(0, (65 + n % 26) as u8 as char);
        if n < 26 {
            break;
        }
        n = n / 26 - 1
    }
    s
}
fn paragraphs(s: &str, slide: bool) -> Result<Parts, String> {
    let d = Document::parse(s).map_err(|_| BAD)?;
    let mut out = vec![];
    for (i, p) in d.descendants().filter(|n| n.has_tag_name("p")).enumerate() {
        let mut text = String::new();
        for t in p.descendants().filter(|t| t.is_element()) {
            match t.tag_name().name() {
                "t" => text.push_str(t.text().unwrap_or("")),
                "tab" | "br" => text.push(' '),
                _ => {}
            }
        }
        if !text.trim().is_empty() {
            out.push((
                if slide {
                    String::new()
                } else {
                    format!("第 {} 段", i + 1)
                },
                text,
            ))
        }
    }
    Ok(out)
}
pub fn parse(bytes: &[u8], ext: &str) -> Result<Parts, String> {
    let mut z = ZipArchive::new(Cursor::new(bytes)).map_err(|_| BAD)?;
    if z.len() > 4096 {
        return Err(LARGE.into());
    }
    let mut total = 0u64;
    for i in 0..z.len() {
        let f = z.by_index(i).map_err(|_| BAD)?;
        total = total.saturating_add(f.size());
        if total > 96 * 1024 * 1024 || f.size() > 32 * 1024 * 1024 {
            return Err(LARGE.into());
        }
    }
    let mut out = vec![];
    match ext {
        "docx" => out = paragraphs(&xml(&mut z, "word/document.xml")?, false)?,
        "pptx" => {
            let manifest = xml(&mut z, "ppt/presentation.xml")?;
            let rels = xml(&mut z, "ppt/_rels/presentation.xml.rels")?;
            let doc = Document::parse(&manifest).map_err(|_| BAD)?;
            let links = Document::parse(&rels).map_err(|_| BAD)?;
            for (i, n) in doc
                .descendants()
                .filter(|n| n.has_tag_name("sldId"))
                .enumerate()
            {
                let rid = n
                    .attributes()
                    .find(|a| a.name() == "id" && a.namespace().is_some())
                    .ok_or(BAD)?
                    .value();
                let target = links
                    .descendants()
                    .find(|r| r.attribute("Id") == Some(rid))
                    .and_then(|r| r.attribute("Target"))
                    .ok_or(BAD)?;
                let path = target.strip_prefix("/ppt/").unwrap_or(target);
                if !path.starts_with("slides/") || path.contains("..") {
                    return Err(BAD.into());
                }
                let parts = paragraphs(&xml(&mut z, &format!("ppt/{path}"))?, true)?;
                let text = parts
                    .into_iter()
                    .map(|p| p.1)
                    .collect::<Vec<_>>()
                    .join("\n");
                if !text.is_empty() {
                    out.push((format!("第 {} 张幻灯片", i + 1), text))
                }
            }
        }
        "xlsx" => {
            let mut x = Xlsx::new(Cursor::new(bytes)).map_err(|_| BAD)?;
            let mut size = 0;
            for sheet in x.sheet_names() {
                let mut cells = x.worksheet_cells_reader(&sheet).map_err(|_| BAD)?;
                while let Some(c) = cells.next_cell().map_err(|_| BAD)? {
                    let (r, k) = c.get_position();
                    let v = Data::from(c.get_value().clone()).to_string();
                    if v.trim().is_empty() {
                        continue;
                    }
                    size += v.len() + sheet.len();
                    if size > 8 * 1024 * 1024 || out.len() >= 50000 {
                        return Err(LARGE.into());
                    }
                    out.push((format!("{} · {}{}", sheet, col(k), r + 1), v))
                }
            }
        }
        _ => return Err(BAD.into()),
    }
    if out.is_empty() {
        return Err("文档没有可提取的文字或缓存值".into());
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    fn package(files: &[(&str, &str)]) -> Vec<u8> {
        let mut w = zip::ZipWriter::new(Cursor::new(Vec::new()));
        for &(name, body) in files {
            w.start_file(name, zip::write::SimpleFileOptions::default())
                .unwrap();
            w.write_all(body.as_bytes()).unwrap();
        }
        w.finish().unwrap().into_inner()
    }
    #[test]
    fn office_content() {
        let doc = package(&[(
            "word/document.xml",
            r#"<w:document xmlns:w="urn:word"><w:p/><w:p><w:r><w:t>报价</w:t></w:r><w:r><w:t>确认</w:t></w:r></w:p></w:document>"#,
        )]);
        assert_eq!(
            parse(&doc, "docx").unwrap(),
            vec![("第 2 段".into(), "报价确认".into())]
        );
        let ppt = package(&[
            (
                "ppt/presentation.xml",
                r#"<p:presentation xmlns:p="urn:p" xmlns:r="urn:r"><p:sldId id="2" r:id="b"/><p:sldId id="1" r:id="a"/></p:presentation>"#,
            ),
            (
                "ppt/_rels/presentation.xml.rels",
                r#"<Relationships><Relationship Id="a" Target="slides/slide1.xml"/><Relationship Id="b" Target="slides/slide2.xml"/></Relationships>"#,
            ),
            ("ppt/slides/slide1.xml", "<s><p><t>结尾</t></p></s>"),
            ("ppt/slides/slide2.xml", "<s><p><t>开场</t></p></s>"),
        ]);
        assert_eq!(
            parse(&ppt, "pptx").unwrap()[0],
            ("第 1 张幻灯片".into(), "开场".into())
        );
        assert_eq!(col(26), "AA");
        assert!(parse(b"broken", "xlsx").is_err());
    }
    #[test]
    fn project_material() {
        let doc = std::fs::read("../../序间-晨雾/序间-产品项目书.docx").unwrap();
        assert!(parse(&doc, "docx")
            .unwrap()
            .iter()
            .any(|(_, s)| s.contains("序间")));
        let book = std::fs::read(
            "../../outputs/01a2c56a-da93-7ff0-b71c-de597567a454/序间-开发任务与验收.xlsx",
        )
        .unwrap();
        let cells = parse(&book, "xlsx").unwrap();
        assert!(cells
            .iter()
            .any(|(l, v)| l == "任务清单 · A2" && v == "T01"));
    }
}
