use tauri::{webview::WebviewWindowBuilder, Url};
use tauri_plugin_opener::OpenerExt;

fn stays_in_wecal(url: &Url) -> bool {
    if matches!(url.scheme(), "about" | "tauri") {
        return true;
    }

    let Some(host) = url.host_str() else {
        return false;
    };

    host == "wecal-juhoon-lim.vercel.app"
        || host == "wecal-ynrf.vercel.app"
        || host == "kauth.kakao.com"
        || host == "toss.im"
        || host.ends_with(".kakao.com")
        || host.ends_with(".tosspayments.com")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_handle = app.handle().clone();
            let window_config = app
                .config()
                .app
                .windows
                .first()
                .expect("main window configuration is required");

            WebviewWindowBuilder::from_config(app, window_config)?
                .on_navigation(move |url| {
                    if stays_in_wecal(url) {
                        true
                    } else {
                        let _ = app_handle
                            .opener()
                            .open_url(url.as_str(), None::<&str>);
                        false
                    }
                })
                .build()?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
