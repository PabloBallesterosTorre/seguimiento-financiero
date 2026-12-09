use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

/// La app de escritorio es una ventana sobre la web de producción: los datos siguen en
/// Supabase y cada despliegue en Vercel llega aquí sin reinstalar.
const APP_URL: &str = "https://seguimiento-financiero.vercel.app";

pub fn run() {
    tauri::Builder::default()
        // Si ya está abierta, un segundo lanzamiento solo trae la ventana al frente.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        // Recuerda tamaño y posición de la ventana entre sesiones.
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let url: tauri::Url = APP_URL.parse()?;
            let host = url.host_str().map(str::to_owned);

            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("Seguimiento Financiero")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                // Deja que la web gestione el arrastrar y soltar (p. ej. extractos).
                .disable_drag_drop_handler()
                // Los enlaces a otros sitios se abren en el navegador del sistema.
                .on_navigation(move |destino| {
                    if destino.host_str() == host.as_deref() {
                        return true;
                    }
                    if matches!(destino.scheme(), "http" | "https") {
                        let _ = handle.opener().open_url(destino.as_str(), None::<&str>);
                        return false;
                    }
                    true
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("no se pudo arrancar Seguimiento Financiero");
}
