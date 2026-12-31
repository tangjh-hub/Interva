#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod agent;
mod office;
mod pets;
mod vault;
use std::sync::Mutex;
use tauri::{
    menu::MenuBuilder, tray::TrayIconBuilder, AppHandle, LogicalSize, Manager, PhysicalPosition,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
#[derive(Default)]
struct Probe(Mutex<String>);
#[tauri::command]
fn probe(app: AppHandle, view: String) {
    if cfg!(debug_assertions) && std::env::var_os("INTERVA_SMOKE").is_some() {
        *app.state::<Probe>().0.lock().unwrap() = view;
    }
}
use std::sync::atomic::{AtomicBool, Ordering};
#[derive(Default)]
struct PetHidden(AtomicBool, AtomicBool);
fn sync_pet(a: &AppHandle) {
    let (Some(main), Some(pet)) = (a.get_webview_window("main"), a.get_webview_window("pet"))
    else {
        return;
    };
    let show = !a.state::<PetHidden>().0.load(Ordering::Relaxed)
        && (!main.is_visible().unwrap_or(true) || main.is_minimized().unwrap_or(false));
    if pet.is_visible().ok() != Some(show) {
        let _ = if show { pet.show() } else { pet.hide() };
    }
}
struct Binding(Mutex<String>);
fn show(app: &AppHandle, mode: &str) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.eval(format!("window.openMist?.('{mode}')"));
    }
}
fn toggle(app: &AppHandle) {
    show(app, "toggle")
}
#[tauri::command]
fn bind(app: AppHandle, key: String) -> Result<(), String> {
    let code = match key.as_str() {
        "⌥ Space" => "Alt+Space",
        "⌘ K" => "Super+K",
        "⌘ ⇧ Space" => "Super+Shift+Space",
        _ => return Err("未知组合键".into()),
    };
    let state = app.state::<Binding>();
    let mut old = state.0.lock().unwrap();
    if *old == code {
        return Ok(());
    }
    let gs = app.global_shortcut();
    gs.on_shortcut(code, |a, _, e| {
        if e.state() == ShortcutState::Pressed {
            toggle(a)
        }
    })
    .map_err(|_| "快捷键注册失败，请换一个组合键")?;
    if !old.is_empty() {
        if gs.unregister(old.as_str()).is_err() {
            let _ = gs.unregister(code);
            return Err("无法释放原快捷键".into());
        }
    }
    *old = code.into();
    Ok(())
}
#[tauri::command]
fn launch(app: AppHandle, mode: String) {
    match mode.as_str() {
        "library" | "settings" | "quick" => show(&app, &mode),
        _ => (),
    }
}
#[tauri::command]
fn surface(window: tauri::WebviewWindow, mode: String) -> tauri::Result<()> {
    if window.label() != "main" {
        return Ok(());
    }
    if mode == "hide" {
        window.hide()?;
        sync_pet(window.app_handle());
        return Ok(());
    }
    let small = mode == "quick";
    let (mut x, mut y): (f64, f64) = if small { (728., 550.) } else { (1220., 800.) };
    if let Some(m) = window.current_monitor()? {
        let bounds = m.work_area().size.to_logical::<f64>(m.scale_factor());
        x = x.min(bounds.width);
        y = y.min(bounds.height);
    }
    if window.is_minimized()? {
        window.unminimize()?;
    }
    if window.is_fullscreen()? {
        window.set_fullscreen(false)?;
    }
    window.set_decorations(!small)?;
    if !small {
        window.set_title_bar_style(tauri::TitleBarStyle::Overlay)?;
    }
    window.set_shadow(!small)?;
    window.set_always_on_top(small)?;
    window.set_resizable(!small)?;
    window.set_size(LogicalSize::new(x, y))?;
    window.center()?;
    window.show()?;
    sync_pet(window.app_handle());
    window.set_focus()?;
    Ok(())
}
#[tauri::command]
fn locate(window: tauri::WebviewWindow, size: u32, reset: bool) -> tauri::Result<()> {
    if window.label() != "pet" {
        return Ok(());
    }
    let n = size.clamp(80, 180);
    window.set_size(LogicalSize::new(n, n))?;
    if reset {
        if let Some(m) = window.primary_monitor()? {
            let r = m.work_area();
            let d = ((n + 36) as f64 * m.scale_factor()) as i32;
            window.set_position(PhysicalPosition::new(
                r.position.x + r.size.width as i32 - d,
                r.position.y + r.size.height as i32 - d,
            ))?;
        }
    }
    sync_pet(window.app_handle());
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .manage(PetHidden::default()).manage(vault::WorkMode::default()).manage(vault::Queue::default()).manage(Probe::default()).manage(Binding(Mutex::new(String::new())))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![bind, launch, surface, locate, probe, pets::pet_catalog, pets::pet_sheet,vault::choose_local,vault::index_one,vault::discard,vault::find_local,vault::read_local,vault::work_mode,agent::route_question,vault::local_map,vault::local_evidence,agent::synthesize,agent::extract_links,vault::compare_text])
        .setup(|app| {
            if cfg!(debug_assertions) && std::env::var_os("INTERVA_SMOKE").is_some() {
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    let wait = |n| std::thread::sleep(std::time::Duration::from_millis(n));
                    wait(2200);
                    let w = handle.get_webview_window("main").unwrap();
                    let pet = handle.get_webview_window("pet").unwrap();
                    let mut ok = pet.is_visible().unwrap()
                        && !handle.state::<Binding>().0.lock().unwrap().is_empty();
                    eprintln!(
                        "pet={:?} registered={:?}",
                        pet.is_visible(),
                        handle.state::<Binding>().0.lock().unwrap()
                    );
                    for size in [80,148,180] {
                        pet.set_size(LogicalSize::new(size,size)).unwrap();
                        wait(250);
                        pet.eval(r#"(()=>{
                          const c=document.querySelector('#buddy canvas')||document.querySelector('#buddy button>*');
                          const r=c.getBoundingClientRect();
                          const fits=r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
                          window.__TAURI__.core.invoke('probe',{view:[fits,c.tagName,innerWidth,innerHeight,r.x,r.y,r.width,r.height].join(',')})
                        })()"#).unwrap();
                        wait(200);
                        let measurement=handle.state::<Probe>().0.lock().unwrap().clone();
                        eprintln!("pet bounds {measurement}");
                        ok &= measurement.starts_with("true,");
                    }
                    for (js, expected) in [
                        ("window.openMist('toggle')", "quick"),
                        ("window.openMist('library')", "main"),
                        ("window.openMist('settings')", "settings"),
                        ("dlg.close();home()", "hide"),
                    ] {
                        w.eval(js).unwrap();
                        wait(650);
                        w.eval(r#"window.__TAURI__.core.invoke('probe',{view:dlg.open?(document.querySelector('#petList canvas')?'settings-pet':'settings'):!app.hidden&&main.children.length?'main':!panel.hidden&&options.children.length&&panel.getBoundingClientRect().bottom<=innerHeight&&document.activeElement===ask?'quick':app.hidden&&panel.hidden?'hide':[document.activeElement.id,panel.getBoundingClientRect().bottom,innerHeight,options.children.length].join('-')})"#).unwrap();
                        wait(200);
                        let title = handle.state::<Probe>().0.lock().unwrap().clone();
                        let visible = w.is_visible().unwrap_or(false);
                        eprintln!(
                            "{expected} => {title} visible={visible} {:?}",
                            w.inner_size()
                        );
                        eprintln!("decorated={:?} pet={:?}",w.is_decorated(),pet.is_visible());
                        ok &= pet.is_visible().unwrap()==(expected=="hide");
                        if expected=="main"{
                          ok &= w.is_decorated().unwrap() && w.is_minimizable().unwrap() && w.is_closable().unwrap() && w.is_resizable().unwrap();
                          w.minimize().unwrap();
                          for _ in 0..45{wait(100);if w.is_minimized().unwrap()&&pet.is_visible().unwrap(){break}}
                          eprintln!("minimized={:?} pet={:?}",w.is_minimized(),pet.is_visible());
                          ok &= w.is_minimized().unwrap() && pet.is_visible().unwrap();
                          w.unminimize().unwrap();
                          for _ in 0..45{wait(100);if !w.is_minimized().unwrap()&&!pet.is_visible().unwrap(){break}}
                          w.set_focus().unwrap();wait(750);
                          ok &= !pet.is_visible().unwrap();
                          w.set_fullscreen(true).unwrap();
                          for _ in 0..45{wait(100);if w.is_fullscreen().unwrap(){break}}
                          wait(900);
                          eprintln!("fullscreen={:?} pet={:?}",w.is_fullscreen(),pet.is_visible());
                          ok &= w.is_fullscreen().unwrap() && !pet.is_visible().unwrap();
                          w.set_fullscreen(false).unwrap();wait(1400);
                          w.close().unwrap();wait(650);
                          eprintln!("closed visible={:?} pet={:?}",w.is_visible(),pet.is_visible());
                          ok &= !w.is_visible().unwrap() && pet.is_visible().unwrap();
                        }
                        ok &= visible == (expected != "hide") && (title == expected || (expected=="settings" && title=="settings-pet"));
                    }
                    for close in ["dlg.querySelector('button.primary[data-dismiss]').click()", "dlg.querySelector('header button').click()", "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"] {
                        w.eval("window.openMist('settings')").unwrap();wait(500);
                        w.eval(close).unwrap();wait(500);
                        let restored=!w.is_visible().unwrap() && pet.is_visible().unwrap();
                        eprintln!("settings dismissal {close} restored={restored}");
                        ok &= restored;
                    }
                    let fixture=std::path::Path::new("../Kbase/报价-V2.txt").canonicalize().unwrap();
                    let earlier=fixture.with_file_name("报价-V1.txt");
                    let watch_file=std::env::temp_dir().canonicalize().unwrap().join(format!("iv-watch-smoke-{}.txt",std::process::id()));
                    std::fs::write(&watch_file,"旧文本").unwrap();
                    vault::stage(&handle,vec![earlier,fixture,watch_file.clone()]);
                    wait(700);
                    w.eval("document.getElementById('commitFiles')?.click()").unwrap();
                    wait(2300);
                    w.eval("document.getElementById('commitFiles')?.click()").unwrap();
                    wait(500);
                    w.eval("let box=document.getElementById('query');box.value='28000';box.dispatchEvent(new Event('input'))").unwrap();
                    wait(800);
                    w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('#localBody .matched')?.textContent.includes('28000')?'live-ok':(document.getElementById('localCount')?.textContent||'no local')})"#).unwrap();
                    wait(250);
                    let result=handle.state::<Probe>().0.lock().unwrap().clone();
                    eprintln!("native import and search {result}");
                    ok &= result=="live-ok";
                    w.eval("document.querySelector('#side button.outline')?.click(); document.getElementById('query').value='24000'; document.getElementById('query').dispatchEvent(new Event('input'))").unwrap();
                    wait(700);
                    w.eval("document.querySelector('#side button.outline')?.click()").unwrap();
                    wait(600);
                    w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('.moneyDelta')?.textContent.includes('2,000')?'compare-ok':'compare-failed'})"#).unwrap();
                    wait(250);
                    let result=handle.state::<Probe>().0.lock().unwrap().clone();
                    eprintln!("native diff {result}");
                    ok &= result=="compare-ok";
                    w.eval("library()").unwrap();
                    wait(400);
                    w.eval("document.getElementById('query').value='自动追踪验证';document.getElementById('query').dispatchEvent(new Event('input'))").unwrap();
                    wait(500);
                    std::fs::write(&watch_file,"自动追踪验证").unwrap();
                    wait(5400);
                    w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('#localBody')?.textContent.includes('自动追踪验证')?'updated':'miss'})"#).unwrap();
                    wait(250);
                    let result=handle.state::<Probe>().0.lock().unwrap().clone();
                    eprintln!("watch {result}");
                    ok &= result=="updated";
                    w.eval("document.querySelector('[data-lab=graph]').click()").unwrap();
                    wait(1100);
                    w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('.skyInfo')?.innerText.includes('本机')&&document.querySelector('.pins')?.innerText.includes('报价')?'vault-map-ok':'vault-map-fail'})"#).unwrap();
                    wait(350);
                    let map=handle.state::<Probe>().0.lock().unwrap().clone();
                    eprintln!("local map {map}");ok &= map=="vault-map-ok";
                    w.eval("document.querySelector('#viewFixture').click()").unwrap();
                    wait(900);
                    w.eval(r#"window.__TAURI__.core.invoke('probe',{view:Number(document.querySelector('#constellation')?.dataset.count)>1700&&document.querySelector('#constellation')?.dataset.engine==='WebGL2'?'orbit-ok':'orbit-fail'})"#).unwrap();
                    wait(300);
                    let status=handle.state::<Probe>().0.lock().unwrap().clone();
                    eprintln!("orbit {status}");
                    ok &= status=="orbit-ok";
                    w.eval(r#"(()=>{const field=document.querySelector('.lookup input');field.value='北辰 网关调试';field.dispatchEvent(new Event('input'));document.querySelector('.matches button').click()})()"#).unwrap();
                    wait(2300);
                    w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('.pins .picked')?.textContent.includes('网关调试')&&document.querySelector('#side h2')?.textContent.includes('网关调试')?'flight-ok':JSON.stringify([document.querySelector('#constellation')?.dataset.focus,document.querySelector('.skyZoom')?.innerText,document.querySelector('.picked')?.textContent,document.querySelector('#side h2')?.textContent,document.querySelector('.matches')?.childElementCount,document.querySelector('#constellation')?.clientWidth])})"#).unwrap();
                    wait(350);
                    let flight=handle.state::<Probe>().0.lock().unwrap().clone();
                    eprintln!("flight {flight}");
                    ok &= flight=="flight-ok";
                    if std::env::var_os("INTERVA_MODEL_TEST").is_some(){
                        w.eval("document.querySelector('[data-lab=agent]').click();document.querySelector('#labForm input').value='采集网关多少钱？';document.querySelector('#labForm').requestSubmit()").unwrap();
                        for _ in 0..38 {
                            wait(800);
                            w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('#thread')?.innerText.includes('Qwen3')&&document.querySelector('#thread article button')&&/2[48],?000/.test(document.querySelector('#thread')?.innerText)?'model-ok':'waiting'})"#).unwrap();
                            wait(200);
                            if handle.state::<Probe>().0.lock().unwrap().as_str()=="model-ok"{break}
                        }
                        let status=handle.state::<Probe>().0.lock().unwrap().clone();
                        eprintln!("agent {status}");ok &= status=="model-ok";
                        w.eval("document.querySelector('#thread article button')?.click()").unwrap();
                        wait(600);
                        w.eval("document.querySelector('#realLocate')?.click()").unwrap();
                        wait(1600);
                        w.eval(r#"window.__TAURI__.core.invoke('probe',{view:document.querySelector('#side h2')?.innerText.includes('报价')?'graph-ok':'failed'})"#).unwrap();
                        wait(200);
                        let status=handle.state::<Probe>().0.lock().unwrap().clone();
                        eprintln!("graph {status}");ok &= status=="graph-ok";
                        w.eval(r#"window.__TAURI__.core.invoke('local_evidence',{question:'采集网关',only:null}).then(async rows=>{
                          const item=rows.find(r=>r[1].includes('V2'));
                          const selected=await window.__TAURI__.core.invoke('local_evidence',{question:'采集网关',only:item[0]});
                          window.__TAURI__.core.invoke('probe',{view:selected.length===1&&selected[0][3].includes('28000')?'scope-ok':'scope-fail'})
                        })"#).unwrap();
                        wait(950);
                        let status=handle.state::<Probe>().0.lock().unwrap().clone();
                        eprintln!("single file {status}");ok &= status=="scope-ok";
                    }
                    handle.exit(if ok { 0 } else { 1 });
                });
            }
            vault::watch(app.handle().clone());
            app.set_activation_policy(tauri::ActivationPolicy::Regular);
            let menu = MenuBuilder::new(app)
                .text("library", "打开序间 · 本地知识库")
                .text("quick", "快速搜索")
                .text("settings", "外观与快捷键")
                .separator()
                .text("reset", "找回桌宠")
                .text("hide", "隐藏桌宠")
                .separator()
                .text("exit", "退出序间")
                .build()?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("序间 Interva")
                .menu(&menu)
                .on_menu_event(|a, e| match e.id.as_ref() {
                    "exit" => a.exit(0),
                    "reset" => {
                        a.state::<PetHidden>().0.store(false,Ordering::Relaxed);
                        let _ = a
                            .get_webview_window("pet")
                            .unwrap()
                            .eval("window.resetPet()");
                    }
                    "hide" => {
                        a.state::<PetHidden>().0.store(true,Ordering::Relaxed);
                        let _ = a.get_webview_window("pet").unwrap().hide();
                    }
                    id => show(a, id),
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop {paths,..})=e{
                vault::stage(w.app_handle(),paths.clone());
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                if w.label()=="main"{
                    let _=w.get_webview_window("main").unwrap().eval("if(dlg.open)dlg.close()");
                }
                let _ = w.hide();
                sync_pet(w.app_handle());
            }else if w.label()=="main" && matches!(e,tauri::WindowEvent::Focused(_)|tauri::WindowEvent::Resized(_)){
                if w.state::<PetHidden>().1.swap(true,Ordering::Relaxed){return}
                let a=w.app_handle().clone();
                std::thread::spawn(move||{
                 for delay in [180,320,650]{
                    std::thread::sleep(std::time::Duration::from_millis(delay));
                    sync_pet(&a);
                 }
                 a.state::<PetHidden>().1.store(false,Ordering::Relaxed);
                 sync_pet(&a);
                });
            }
        })
        .build(tauri::generate_context!())
        .expect("序间启动失败")
        .run(|app,event| {
            if let tauri::RunEvent::Reopen { .. } = event {
                if let Some(w) = app.get_webview_window("main") {
                    if w.is_visible().unwrap_or(false) && w.is_decorated().unwrap_or(false) {
                        let _ = w.unminimize();
                        let _ = w.set_focus();
                        sync_pet(app);
                    } else {
                        show(app,"library");
                    }
                }
            }
        })
}
