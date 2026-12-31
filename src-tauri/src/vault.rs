use rusqlite::{params, Connection, OptionalExtension};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::{LazyLock, Mutex},
    time::Duration,
};
use tauri::{AppHandle, Manager};
#[derive(Default)]
pub struct WorkMode(Mutex<(bool, u64)>);
impl WorkMode {
    pub(crate) fn epoch(&self) -> Result<u64, String> {
        let state = self.0.lock().unwrap();
        if state.0 {
            Ok(state.1)
        } else {
            Err("陪伴模式下工作资料已锁定".into())
        }
    }
    pub(crate) fn check(&self, e: u64) -> Result<(), String> {
        if self.epoch()? == e {
            Ok(())
        } else {
            Err("工作状态已变更".into())
        }
    }
}
#[tauri::command]
pub fn work_mode(window: tauri::WebviewWindow, active: bool) -> R<()> {
    if window.label() != "main" {
        return Err("仅主窗口可切换模式".into());
    }
    let mode = window.state::<WorkMode>();
    let mut state = mode.0.lock().unwrap();
    state.0 = active;
    state.1 += 1;
    let queue = window.state::<Queue>();
    let mut q = queue.0.lock().unwrap();
    q.0 += 1;
    q.1.clear();
    Ok(())
}
type R<T> = Result<T, String>;
const MAX: u64 = 16 * 1024 * 1024;
static WORDS: LazyLock<jieba_rs::Jieba> = LazyLock::new(jieba_rs::Jieba::new);
fn words(s: &str) -> String {
    WORDS
        .cut_for_search(s, false)
        .into_iter()
        .filter(|v| v.chars().any(char::is_alphanumeric))
        .collect::<Vec<_>>()
        .join(" ")
}
fn err(_: rusqlite::Error) -> String {
    "本地索引读写失败，请检查磁盘空间和权限".into()
}
fn connect(path: &Path) -> R<Connection> {
    let db = Connection::open(path).map_err(err)?;
    db.busy_timeout(Duration::from_secs(5)).map_err(err)?;
    db.execute_batch("PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY,path TEXT UNIQUE NOT NULL,name TEXT,hash TEXT,bytes INTEGER,added INTEGER);
 CREATE VIRTUAL TABLE IF NOT EXISTS parts USING fts5(fid UNINDEXED,loc UNINDEXED,body UNINDEXED,tokens);").map_err(err)?;
    Ok(db)
}
fn database(a: &AppHandle) -> R<PathBuf> {
    if cfg!(debug_assertions) && std::env::var_os("INTERVA_SMOKE").is_some() {
        return Ok(
            std::env::temp_dir().join(format!("interva-smoke-{}.sqlite", std::process::id()))
        );
    }
    let dir = a
        .path()
        .app_local_data_dir()
        .map_err(|_| "找不到应用目录")?
        .join("local-v1");
    use std::os::unix::fs::DirBuilderExt;
    fs::DirBuilder::new()
        .recursive(true)
        .mode(0o700)
        .create(&dir)
        .map_err(|_| "无法创建本地库")?;
    Ok(dir.join("library.sqlite"))
}
#[derive(Clone)]
struct Candidate {
    path: PathBuf,
    meta: (u64, std::time::SystemTime),
}
#[derive(Default)]
pub struct Queue(Mutex<(u64, Vec<Option<Candidate>>)>);
fn inspect(path: &Path) -> R<Candidate> {
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or("文件名无效")?;
    if name.starts_with('.') || name.starts_with("~$") || name.ends_with('~') {
        return Err("隐藏或临时文件".into());
    }
    let m = path.symlink_metadata().map_err(|_| "无法访问")?;
    if !m.is_file() || path.canonicalize().ok().as_deref() != Some(path) {
        return Err("跳过目录或链接".into());
    }
    if !matches!(
        path.extension()
            .and_then(|x| x.to_str())
            .unwrap_or("")
            .to_lowercase()
            .as_str(),
        "txt" | "md" | "markdown" | "pdf" | "docx" | "xlsx" | "pptx"
    ) {
        return Err("暂不支持此类型".into());
    }
    if m.len() == 0 || m.len() > MAX {
        return Err("空文件或超过 16 MB".into());
    }
    Ok(Candidate {
        path: path.into(),
        meta: (m.len(), m.modified().map_err(|_| "无法获取修改时间")?),
    })
}
pub fn stage(a: &AppHandle, paths: Vec<PathBuf>) {
    if a.state::<WorkMode>().epoch().is_err() {
        return;
    }
    let state = a.state::<Queue>();
    let mut q = state.0.lock().unwrap();
    if !q.1.is_empty() {
        return;
    }
    q.0 += 1;
    q.1.clear();
    let mut rows = Vec::new();
    for p in paths.iter().take(200) {
        let item = inspect(p);
        rows.push((
            p.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            item.as_ref().map(|x| x.meta.0).unwrap_or(0),
            item.as_ref().err().cloned().unwrap_or_default(),
        ));
        q.1.push(item.ok());
    }
    let batch = q.0;
    drop(q);
    if let Some(w) = a.get_webview_window("main") {
        use tauri::Emitter;
        let _ = w.emit(
            "pending-files",
            (batch, rows, paths.len().saturating_sub(200)),
        );
    }
}
#[tauri::command]
pub async fn choose_local(app: AppHandle) -> R<()> {
    let epoch = app.state::<WorkMode>().epoch()?;
    let out=tauri::async_runtime::spawn_blocking(||std::process::Command::new("/usr/bin/osascript").args(["-l","JavaScript","-e",r#"const a=Application.currentApplication();a.includeStandardAdditions=true; a.activate(); a.chooseFile({withPrompt:"选择本地资料 · TXT、Markdown、PDF、DOCX、XLSX、PPTX",multipleSelectionsAllowed:true}).map(p=>encodeURIComponent(p.toString())).join("\n")"#]).output()).await.map_err(|_|"选择器启动失败")?.map_err(|_|"选择器不可用")?;
    if !out.status.success() {
        return if String::from_utf8_lossy(&out.stderr).contains("-128") {
            Ok(())
        } else {
            Err("文件选择失败，可直接拖入文件".into())
        };
    }
    let paths = String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter_map(|s| {
            tauri::Url::parse(&format!(
                "file:///{}",
                s.replace("%2F", "/").trim_start_matches('/')
            ))
            .ok()?
            .to_file_path()
            .ok()
        })
        .collect();
    app.state::<WorkMode>().check(epoch)?;
    stage(&app, paths);
    Ok(())
}
#[tauri::command]
pub fn discard(app: AppHandle, batch: u64) {
    let state = app.state::<Queue>();
    let mut q = state.0.lock().unwrap();
    if q.0 == batch {
        q.1.clear()
    }
}
#[cfg(test)]
fn ingest(db: &mut Connection, item: Candidate) -> R<String> {
    ingest_guarded(db, item, None)
}
fn ingest_guarded(
    db: &mut Connection,
    item: Candidate,
    guard: Option<(&WorkMode, u64)>,
) -> R<String> {
    let p = &item.path;
    if inspect(p)?.meta != item.meta {
        return Err("文件已改变，请重新选择".into());
    }
    let mut data = Vec::new();
    fs::File::open(p)
        .and_then(|f| f.take(MAX + 1).read_to_end(&mut data))
        .map_err(|_| "读取失败")?;
    if data.len() as u64 != item.meta.0 || inspect(p)?.meta != item.meta {
        return Err("读取期间发生变更".into());
    }
    let hash = format!("{:x}", Sha256::digest(&data));
    let path = p.to_str().ok_or("路径无法识别")?;
    let name = p.file_name().unwrap().to_string_lossy();
    let old: Option<String> = db
        .query_row("SELECT hash FROM files WHERE path=?", [path], |r| r.get(0))
        .optional()
        .map_err(err)?;
    if old.as_ref() == Some(&hash) {
        return Ok("已存在".into());
    }
    let mut parts = Vec::new();
    let ext = p
        .extension()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    if matches!(ext.as_str(), "docx" | "xlsx" | "pptx") {
        parts = crate::office::parse(&data, &ext)?;
    } else if ext == "pdf" {
        let pages = pdf_extract::extract_text_from_mem_by_pages(&data)
            .map_err(|_| "PDF 损坏、加密或无法解析")?;
        for (i, s) in pages.into_iter().enumerate() {
            if !s.trim().is_empty() {
                parts.push((format!("第 {} 页", i + 1), s))
            }
        }
    } else {
        let text = std::str::from_utf8(&data).map_err(|_| "需要 UTF-8 编码")?;
        if text.contains('\0') {
            return Err("非纯文本".into());
        }
        for (i, line) in text.lines().enumerate() {
            if !line.trim().is_empty() {
                parts.push((format!("第 {} 行", i + 1), line.to_owned()))
            }
        }
    }
    if parts.is_empty() {
        return Err("未提取到文字，扫描件需要 OCR".into());
    }
    if parts.len() > 50000 || parts.iter().map(|(_, s)| s.len()).sum::<usize>() > 8 * 1024 * 1024 {
        return Err("正文过长，请拆分文件".into());
    }
    let tx = db.transaction().map_err(err)?;
    let id:i64=tx.query_row("INSERT INTO files(path,name,hash,bytes,added) VALUES(?,?,?,?,unixepoch()) ON CONFLICT(path) DO UPDATE SET hash=excluded.hash,bytes=excluded.bytes,added=excluded.added RETURNING id",params![path,name,hash,item.meta.0],|r|r.get(0)).map_err(err)?;
    tx.execute("DELETE FROM parts WHERE fid=?", [id])
        .map_err(err)?;
    let mut add = tx
        .prepare("INSERT INTO parts(fid,loc,body,tokens) VALUES(?,?,?,?)")
        .map_err(err)?;
    for (loc, s) in parts {
        add.execute(params![id, loc, s, words(&s)]).map_err(err)?;
    }
    drop(add);
    if inspect(p)?.meta != item.meta {
        return Err("文件在处理期间已变更，请重新导入".into());
    }
    let _mode_lock = if let Some((mode, epoch)) = guard {
        let lock = mode.0.lock().unwrap();
        if *lock != (true, epoch) {
            return Err("工作状态已切换，本次导入未提交".into());
        }
        Some(lock)
    } else {
        None
    };
    tx.commit().map_err(err)?;
    Ok(if old.is_some() {
        "已更新"
    } else {
        "已入库"
    }
    .into())
}
#[tauri::command]
pub async fn index_one(app: AppHandle, batch: u64, index: usize) -> R<String> {
    let epoch = app.state::<WorkMode>().epoch()?;
    let item = {
        let state = app.state::<Queue>();
        let mut q = state.0.lock().unwrap();
        if batch != q.0 {
            return Err("选择已过期".into());
        }
        q.1.get_mut(index)
            .and_then(Option::take)
            .ok_or("请重新选择")?
    };
    let path = database(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        ingest_guarded(
            &mut connect(&path)?,
            item,
            Some((&app.state::<WorkMode>(), epoch)),
        )
    })
    .await
    .map_err(|_| "文件解析异常")?
}
type Hit = (i64, String, String, String, String, u64, i64);
fn lookup(db: &Connection, q: &str, today: bool) -> R<Vec<Hit>> {
    let terms = q
        .split_whitespace()
        .take(12)
        .map(|t| format!("\"{}\"", t.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" AND ");
    let sql = if terms.is_empty() {
        "SELECT id,name,path,'','',bytes,added FROM files WHERE ?1='' AND (?2=0 OR date(added,'unixepoch','localtime')=date('now','localtime')) ORDER BY added DESC,id DESC LIMIT 200"
    } else {
        "WITH hits AS (SELECT fid,loc,body,rank AS score FROM parts WHERE parts MATCH ?1 UNION ALL SELECT fid,loc,body,0 FROM parts WHERE instr(lower(body),lower(?3))>0 UNION ALL SELECT id,'文件名','',1 FROM files WHERE instr(lower(name),lower(?3))>0) SELECT id,name,path,loc,substr(body,1,320),bytes,added,min(score) FROM hits JOIN files ON files.id=hits.fid WHERE (?2=0 OR date(added,'unixepoch','localtime')=date('now','localtime')) GROUP BY id ORDER BY min(score),added DESC LIMIT 200"
    };
    let mut stmt = db.prepare(sql).map_err(err)?;
    let mut args: Vec<&dyn rusqlite::ToSql> = vec![&terms, &today];
    if !terms.is_empty() {
        args.push(&q)
    }
    let rows = stmt
        .query_map(args.as_slice(), |r| {
            Ok((
                r.get(0)?,
                r.get(1)?,
                r.get(2)?,
                r.get(3)?,
                r.get(4)?,
                r.get(5)?,
                r.get(6)?,
            ))
        })
        .map_err(err)?;
    rows.collect::<Result<_, _>>().map_err(err)
}
#[tauri::command]
pub async fn find_local(app: AppHandle, query: String, today: bool) -> R<Vec<Hit>> {
    let epoch = app.state::<WorkMode>().epoch()?;
    let path = database(&app)?;
    let hits = tauri::async_runtime::spawn_blocking(move || {
        let db = connect(&path)?;
        let mut hits = lookup(&db, query.trim(), today)?;
        // Only return excerpts we could verify within this query's I/O budget.
        let mut remaining = 16 * 1024 * 1024u64;
        for hit in &mut hits {
            if hit.5 > remaining {
                hit.4.clear();
            } else if !hit.4.is_empty() {
                remaining -= hit.5;
            }
            let original = Path::new(&hit.2);
            let invalid = match inspect(original) {
                Err(_) => Some("原件不可用"),
                Ok(file) if file.meta.0 != hit.5 => Some("原件已变更"),
                Ok(_) if !hit.4.is_empty() && verified(&db, hit.0).is_err() => Some("需要更新"),
                _ => None,
            };
            if let Some(reason) = invalid {
                hit.3 = reason.into();
                hit.4.clear()
            }
        }
        Ok::<_, String>(hits)
    })
    .await
    .map_err(|_| "搜索异常")??;
    app.state::<WorkMode>().check(epoch)?;
    Ok(hits)
}
fn verified(db: &Connection, id: i64) -> R<(String, Vec<u8>)> {
    let (path, hash): (String, String) = db
        .query_row("SELECT path,hash FROM files WHERE id=?", [id], |r| {
            Ok((r.get(0)?, r.get(1)?))
        })
        .map_err(err)?;
    let item = inspect(Path::new(&path)).map_err(|_| "原件不可用，请检查路径")?;
    let data = fs::read(item.path).map_err(|_| "读取失败")?;
    if format!("{:x}", Sha256::digest(&data)) != hash {
        return Err("原件已改变，请重新导入以更新索引".into());
    }
    Ok((path, data))
}
#[tauri::command]
pub async fn compare_text(app: AppHandle, id: i64) -> R<String> {
    let epoch = app.state::<WorkMode>().epoch()?;
    let path = database(&app)?;
    let text = tauri::async_runtime::spawn_blocking(move || {
        let (name, bytes) = verified(&connect(&path)?, id)?;
        if !matches!(
            name.to_lowercase().rsplit('.').next(),
            Some("txt" | "md" | "markdown")
        ) || bytes.len() > 262144
        {
            return Err("请选择 256 KB 以内的 TXT 或 Markdown".to_string());
        }
        String::from_utf8(bytes).map_err(|_| "无法读取文本".to_string())
    })
    .await
    .map_err(|_| "读取异常")??;
    app.state::<WorkMode>().check(epoch)?;
    Ok(text)
}
#[tauri::command]
pub async fn read_local(app: AppHandle, id: i64, open: bool) -> R<Vec<(String, String)>> {
    let epoch = app.state::<WorkMode>().epoch()?;
    let dir = database(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let db = connect(&dir)?;
        let (path, _) = verified(&db, id)?;
        app.state::<WorkMode>().check(epoch)?;
        if open {
            std::process::Command::new("/usr/bin/open")
                .arg(path)
                .spawn()
                .map_err(|_| "无法打开原件")?;
            return Ok(vec![]);
        }
        let mut stmt = db
            .prepare("SELECT loc,body FROM parts WHERE fid=? ORDER BY rowid")
            .map_err(err)?;
        let rows = stmt
            .query_map([id], |r| Ok((r.get(0)?, r.get(1)?)))
            .map_err(err)?;
        let parts = rows.collect::<Result<_, _>>().map_err(err)?;
        app.state::<WorkMode>().check(epoch)?;
        Ok(parts)
    })
    .await
    .map_err(|_| "预览异常")?
}
#[test]
fn quotes() {
    let mut db = connect(Path::new(":memory:")).unwrap();
    for n in [1, 2] {
        let p = PathBuf::from(format!("../../Kbase/报价-V{n}.txt"))
            .canonicalize()
            .unwrap();
        assert_eq!(ingest(&mut db, inspect(&p).unwrap()).unwrap(), "已入库");
        assert_eq!(ingest(&mut db, inspect(&p).unwrap()).unwrap(), "已存在");
    }
    assert_eq!(lookup(&db, "", false).unwrap().len(), 2);
    assert_eq!(lookup(&db, "采集网关", true).unwrap().len(), 2);
    assert_eq!(lookup(&db, "28000", false).unwrap()[0].3, "第 3 行");
    assert_eq!(lookup(&db, "报价", false).unwrap().len(), 2);
    let (_, docs) = map_docs(&db, || Ok(())).unwrap();
    assert_eq!(docs.len(), 2);
    let evidence = retrieve(&db, "采集网关多少钱？", None, || Ok(())).unwrap();
    assert!(evidence
        .iter()
        .any(|e| e.2 == "第 3 行" && e.3.contains("28000")));
    assert!(evidence.iter().any(|e| e.3.contains("24000")));
    assert!(retrieve(&db, "篮球比分", None, || Ok(()))
        .unwrap()
        .is_empty());
    assert_eq!(
        retrieve(&db, "采集网关", Some(docs[0].0), || Ok(()))
            .unwrap()
            .len(),
        1
    );
    assert!(map_docs(&db, || Err("锁定".into())).is_err());
    assert!(lookup(&db, "无此内容", false).unwrap().is_empty());
}

#[test]
fn mixed_batch_and_restart() {
    let root = std::env::temp_dir().join(format!(
        "interva-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&root).unwrap();
    let root = root.canonicalize().unwrap();
    let path = root.join("test.sqlite");
    let mut db = connect(&path).unwrap();
    let mut accepted = 0;
    for n in 0..100 {
        let p = root.join(match n {
            1 => "~$locked.txt".into(),
            2 => "bad.pdf".into(),
            3 => "link.md".into(),
            4 => "binary.txt".into(),
            _ => format!("sample-{n}.md"),
        });
        if n == 3 {
            std::os::unix::fs::symlink(root.join("sample-0.md"), &p).unwrap()
        } else {
            fs::write(
                &p,
                if n == 4 {
                    vec![255]
                } else {
                    format!("编号 {n}\n批量资料\n").into_bytes()
                },
            )
            .unwrap()
        }
        let before = fs::read(&p).unwrap();
        if inspect(&p).and_then(|item| ingest(&mut db, item)).is_ok() {
            accepted += 1
        }
        assert_eq!(before, fs::read(p).unwrap())
    }
    assert_eq!(accepted, 96);
    let p = root.join("sample-0.md");
    let old = inspect(&p).unwrap();
    fs::write(&p, "变更后的新版本").unwrap();
    assert!(ingest(&mut db, old).is_err());
    assert_eq!(ingest(&mut db, inspect(&p).unwrap()).unwrap(), "已更新");
    drop(db);
    let db = connect(&path).unwrap();
    assert_eq!(lookup(&db, "批量资料", false).unwrap().len(), 95);
    assert_eq!(lookup(&db, "新版本", false).unwrap().len(), 1);
}
#[test]
fn pdf() {
    let path = Path::new("../../序间-晨雾/序间-产品项目书.pdf")
        .canonicalize()
        .unwrap();
    let mut db = connect(Path::new(":memory:")).unwrap();
    ingest(&mut db, inspect(&path).unwrap()).unwrap();
    let hits = lookup(&db, "知识", false).unwrap();
    assert!(hits[0].3.ends_with('页'));
}

#[test]
fn rejects_late_tasks() {
    let mode = WorkMode::default();
    assert!(mode.epoch().is_err());
    *mode.0.lock().unwrap() = (true, 1);
    let old = mode.epoch().unwrap();
    *mode.0.lock().unwrap() = (true, 3);
    assert!(mode.check(old).is_err());
    let mut db = connect(Path::new(":memory:")).unwrap();
    let p = Path::new("../../Kbase/报价-V1.txt").canonicalize().unwrap();
    assert!(ingest_guarded(&mut db, inspect(&p).unwrap(), Some((&mode, old))).is_err());
    assert!(lookup(&db, "", false).unwrap().is_empty());
}

// Poll confirmed paths only. Two identical samples protect atomic replacement saves.
#[derive(Default)]
struct Watch {
    seen: std::collections::HashMap<String, Option<(u64, std::time::SystemTime)>>,
    pending: std::collections::HashMap<String, Option<(u64, std::time::SystemTime)>>,
}
impl Watch {
    fn tick(&mut self, db: &mut Connection, mode: &WorkMode, epoch: u64) -> R<(usize, usize)> {
        let paths = db
            .prepare("SELECT path FROM files")
            .map_err(err)?
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(err)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(err)?;
        let (mut changed, mut failed) = (0, 0);
        for path in paths {
            mode.check(epoch)?;
            let file = inspect(Path::new(&path));
            let meta = file.as_ref().ok().map(|f| f.meta);
            if self.seen.get(&path) == Some(&meta) {
                self.pending.remove(&path);
                continue;
            }
            if self.pending.insert(path.clone(), meta) != Some(meta) {
                continue;
            }
            self.pending.remove(&path);
            let result = file.and_then(|item| {
                std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                    ingest_guarded(db, item, Some((mode, epoch)))
                }))
                .unwrap_or_else(|_| Err("解析异常".into()))
            });
            mode.check(epoch)?;
            match result {
                Ok(msg) if msg != "已存在" => changed += 1,
                Err(_) => failed += 1,
                _ => {}
            }
            self.seen.insert(path, meta);
        }
        Ok((changed, failed))
    }
}
pub fn watch(app: AppHandle) {
    use tauri::Emitter;
    std::thread::spawn(move || {
        let mut state = Watch::default();
        let mut last = 0;
        loop {
            std::thread::sleep(Duration::from_secs(2));
            let mode = app.state::<WorkMode>();
            let Ok(epoch) = mode.epoch() else { continue };
            if last != epoch {
                state = Watch::default();
                last = epoch
            }
            let Ok(path) = database(&app) else { continue };
            if !path.exists() {
                continue;
            }
            let Ok(mut db) = connect(&path) else { continue };
            if let Ok((ok, bad)) = state.tick(&mut db, &mode, epoch) {
                if ok + bad > 0 && mode.check(epoch).is_ok() {
                    let _ = app.emit_to("main", "index-updated", (ok, bad));
                }
            }
        }
    });
}
#[test]
fn saves() {
    let root = std::env::temp_dir().join(format!("iv-watch-{}", std::process::id()));
    fs::create_dir_all(&root).unwrap();
    let p = root.canonicalize().unwrap().join("changes.md");
    fs::write(&p, "第一版资料").unwrap();
    let mut db = connect(Path::new(":memory:")).unwrap();
    let mode = WorkMode(Mutex::new((true, 1)));
    ingest(&mut db, inspect(&p).unwrap()).unwrap();
    let mut w = Watch::default();
    fs::write(&p, "新的报价内容").unwrap();
    assert!(w.tick(&mut db, &mode, 0).is_err());
    assert_eq!(w.tick(&mut db, &mode, 1).unwrap(), (0, 0));
    assert_eq!(w.tick(&mut db, &mode, 1).unwrap(), (1, 0));
    assert!(lookup(&db, "第一版", false).unwrap().is_empty());
    assert_eq!(lookup(&db, "新", false).unwrap().len(), 1);
}

// Read-only projections. Never expose paths, stale snippets, or demo records.
type LocalDoc = (i64, String, String, i64, Vec<String>);
type Evidence = (i64, String, String, String);
fn useful(t: &str) -> bool {
    t.chars().count() >= 2
        && t.chars().count() <= 32
        && t.chars().any(char::is_alphabetic)
        && !matches!(
            t,
            "我们"
                | "什么"
                | "多少"
                | "哪个"
                | "如何"
                | "有没有"
                | "需要"
                | "以及"
                | "是否"
                | "进行"
                | "哪些"
                | "怎么"
                | "帮我"
                | "关于"
                | "可以"
                | "请问"
                | "文件"
                | "内容"
                | "这个"
                | "总结"
                | "根据"
                | "资料"
                | "项目"
                | "对比"
                | "比较"
                | "变化"
                | "分别"
        )
}
fn map_docs(db: &Connection, check: impl Fn() -> R<()>) -> R<(usize, Vec<LocalDoc>)> {
    let total: i64 = db
        .query_row("SELECT count(*) FROM files", [], |r| r.get(0))
        .map_err(err)?;
    let mut docs = vec![];
    let mut folders = std::collections::HashMap::new();
    let mut budget = 128 * 1024 * 1024u64;
    let mut stmt = db
        .prepare(
            "SELECT id,name,path,added,bytes FROM files ORDER BY added DESC,id DESC LIMIT 1000",
        )
        .map_err(err)?;
    let mut rows = stmt.query([]).map_err(err)?;
    while let Some(row) = rows.next().map_err(err)? {
        check()?;
        let (id, name, path, added, size): (i64, String, String, i64, u64) = (
            row.get(0).map_err(err)?,
            row.get(1).map_err(err)?,
            row.get(2).map_err(err)?,
            row.get(3).map_err(err)?,
            row.get(4).map_err(err)?,
        );
        if size > budget {
            continue;
        }
        budget -= size;
        if verified(db, id).is_err() {
            continue;
        }
        let mut counts = std::collections::BTreeMap::new();
        let mut query = db
            .prepare_cached(
                "SELECT substr(tokens,1,768) FROM parts WHERE fid=? ORDER BY rowid LIMIT 32",
            )
            .map_err(err)?;
        let tokens = query
            .query_map([id], |r| r.get::<_, String>(0))
            .map_err(err)?;
        for line in tokens {
            for term in line.map_err(err)?.split_whitespace().filter(|v| useful(v)) {
                *counts.entry(term.to_string()).or_insert(0usize) += 1;
            }
        }
        let mut tags: Vec<_> = counts.into_iter().collect();
        tags.sort_by_key(|v| std::cmp::Reverse((v.1, v.0.chars().count())));
        let folder = Path::new(&path)
            .parent()
            .and_then(Path::file_name)
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        let parent = Path::new(&path)
            .parent()
            .unwrap_or(Path::new(""))
            .to_owned();
        let aliases = folders.entry(folder.clone()).or_insert_with(Vec::new);
        if !aliases.contains(&parent) {
            aliases.push(parent.clone())
        }
        let n = aliases.iter().position(|p| p == &parent).unwrap();
        let folder = if n == 0 {
            folder
        } else {
            format!("{folder} · {}", n + 1)
        };
        docs.push((
            id,
            name,
            folder,
            added,
            tags.into_iter().take(6).map(|v| v.0).collect(),
        ));
    }
    Ok((total as usize, docs))
}
fn retrieve(
    db: &Connection,
    q: &str,
    only: Option<i64>,
    check: impl Fn() -> R<()>,
) -> R<Vec<Evidence>> {
    let lower = q.to_lowercase();
    let mut terms: Vec<_> = words(&lower)
        .split_whitespace()
        .filter(|s| useful(s) || s.parse::<u64>().is_ok())
        .map(str::to_owned)
        .collect();
    terms.sort();
    terms.dedup();
    terms.truncate(24);
    if terms.is_empty() {
        return Ok(vec![]);
    }
    let pattern = terms
        .iter()
        .map(|s| format!("\"{}\"", s.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" OR ");
    let sql="WITH matches AS (SELECT rowid AS rid,rank AS score FROM parts WHERE parts MATCH ?1 AND (?2 IS NULL OR fid=?2) ORDER BY rank LIMIT 240)
 SELECT f.id,f.name,p.loc,p.body,f.bytes FROM matches m JOIN parts p ON p.rowid=m.rid JOIN files f ON f.id=p.fid ORDER BY m.score";
    let mut stmt = db.prepare(sql).map_err(err)?;
    let mut rows = stmt.query(params![pattern, only]).map_err(err)?;
    let mut result = vec![];
    let mut budget = 64 * 1024 * 1024u64;
    let mut checked = std::collections::HashMap::new();
    while let Some(r) = rows.next().map_err(err)? {
        check()?;
        let id: i64 = r.get(0).map_err(err)?;
        let n = checked.entry(id).or_insert(0usize);
        if *n >= 3 {
            continue;
        }
        if *n == 0 {
            let bytes: u64 = r.get(4).map_err(err)?;
            if bytes > budget {
                continue;
            }
            budget -= bytes;
            if verified(db, id).is_err() {
                *n = 3;
                continue;
            }
        }
        let body: String = r.get(3).map_err(err)?;
        let at = terms
            .iter()
            .filter_map(|v| body.find(v))
            .min()
            .unwrap_or_default();
        let start = body[..at].chars().count().saturating_sub(80);
        result.push((
            id,
            r.get(1).map_err(err)?,
            r.get(2).map_err(err)?,
            body.chars().skip(start).take(420).collect(),
        ));
        *n += 1;
        if result.len() == 8 {
            break;
        }
    }
    Ok(result)
}
fn read_index<T: Send + 'static>(
    window: &tauri::WebviewWindow,
    run: impl FnOnce(&Connection, &dyn Fn() -> R<()>) -> R<T> + Send + 'static,
) -> R<tauri::async_runtime::JoinHandle<R<T>>> {
    if window.label() != "main" {
        return Err("限主窗口使用".into());
    }
    let app = window.app_handle().clone();
    let epoch = app.state::<WorkMode>().epoch()?;
    let path = database(&app)?;
    Ok(tauri::async_runtime::spawn_blocking(move || {
        let mode = app.state::<WorkMode>();
        let check = || mode.check(epoch);
        check()?;
        let mut db = connect(&path)?;
        let tx = db.transaction().map_err(err)?;
        let out = run(&tx, &check)?;
        check()?;
        Ok(out)
    }))
}
#[tauri::command]
pub async fn local_map(window: tauri::WebviewWindow) -> R<(usize, Vec<LocalDoc>)> {
    read_index(&window, |db, c| map_docs(db, c))?
        .await
        .map_err(|_| "星图读取中断")?
}
#[tauri::command]
pub async fn local_evidence(
    window: tauri::WebviewWindow,
    question: String,
    only: Option<i64>,
) -> R<Vec<Evidence>> {
    if question.chars().count() > 240 {
        return Err("问题过长".into());
    }
    read_index(&window, move |db, c| retrieve(db, &question, only, c))?
        .await
        .map_err(|_| "检索中断")?
}
