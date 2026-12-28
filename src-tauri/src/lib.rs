mod armazenamento;

use armazenamento::{
    gravar_arquivo_atomico, ler_config_desktop, ler_dados_ou_anterior, montar_status,
    salvar_config_desktop, salvar_copia_datada, salvar_dados_com_backup, ArquivoTexto,
    StatusArmazenamentoDesktop, LIMITE_COPIAS_DATADAS,
};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Manager};

fn obter_pasta_dados(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .document_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| format!("Não foi possível localizar a pasta Documentos: {e}"))?;
    let pasta = base.join("Controle de Cria");
    fs::create_dir_all(&pasta)
        .map_err(|e| format!("Não foi possível criar a pasta {}: {e}", pasta.display()))?;
    Ok(pasta)
}

#[tauri::command]
fn carregar_dados_disco(app: AppHandle) -> Result<Option<String>, String> {
    let pasta = obter_pasta_dados(&app)?;
    ler_dados_ou_anterior(&pasta)
}

#[tauri::command]
fn salvar_dados_disco(
    app: AppHandle,
    conteudo: String,
    forcar_backup_nuvem: Option<bool>,
) -> Result<StatusArmazenamentoDesktop, String> {
    let pasta = obter_pasta_dados(&app)?;
    salvar_dados_com_backup(&pasta, &conteudo, forcar_backup_nuvem.unwrap_or(false))?;
    Ok(montar_status(&pasta))
}

#[tauri::command]
fn obter_status_desktop(app: AppHandle) -> Result<StatusArmazenamentoDesktop, String> {
    let pasta = obter_pasta_dados(&app)?;
    Ok(montar_status(&pasta))
}

#[tauri::command]
fn definir_pasta_backup_automatico(
    app: AppHandle,
    caminho: Option<String>,
) -> Result<StatusArmazenamentoDesktop, String> {
    let pasta = obter_pasta_dados(&app)?;
    let mut config = ler_config_desktop(&pasta);

    let limpo = caminho
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    if let Some(ref destino) = limpo {
        fs::create_dir_all(destino)
            .map_err(|e| format!("Não foi possível usar a pasta escolhida: {e}"))?;
    }

    config.pasta_backup_automatico = limpo;
    config.ultimo_erro_backup = None;
    salvar_config_desktop(&pasta, &config)?;

    if config.pasta_backup_automatico.is_some() {
        if let Some(dados) = ler_dados_ou_anterior(&pasta)? {
            salvar_dados_com_backup(&pasta, &dados, true)?;
        }
    }

    Ok(montar_status(&pasta))
}

#[tauri::command]
fn executar_backup_automatico_agora(app: AppHandle) -> Result<StatusArmazenamentoDesktop, String> {
    let pasta = obter_pasta_dados(&app)?;
    let config = ler_config_desktop(&pasta);
    let destino = config.pasta_backup_automatico.ok_or_else(|| {
        "Nenhuma pasta de cópia automática foi escolhida ainda.".to_string()
    })?;
    let dados = ler_dados_ou_anterior(&pasta)?.ok_or_else(|| {
        "Ainda não há dados salvos no arquivo local para copiar.".to_string()
    })?;

    salvar_copia_datada(Path::new(&destino), &dados, LIMITE_COPIAS_DATADAS)?;

    let mut atualizado = ler_config_desktop(&pasta);
    atualizado.ultimo_backup_automatico_em = Some(chrono::Local::now().timestamp_millis());
    atualizado.ultimo_erro_backup = None;
    salvar_config_desktop(&pasta, &atualizado)?;

    Ok(montar_status(&pasta))
}

#[tauri::command]
fn gravar_arquivo_em_caminho(caminho: String, conteudo: String) -> Result<(), String> {
    gravar_arquivo_atomico(Path::new(&caminho), &conteudo, None)
}

#[tauri::command]
fn gravar_csvs_em_pasta(pasta: String, arquivos: Vec<ArquivoTexto>) -> Result<(), String> {
    let base = Path::new(&pasta);
    fs::create_dir_all(base)
        .map_err(|e| format!("Não foi possível acessar a pasta {}: {e}", base.display()))?;

    for arquivo in arquivos {
        let caminho = base.join(&arquivo.nome);
        // Adiciona BOM UTF-8 para que acentos abram corretamente no Excel do Windows
        let com_bom = format!("\u{FEFF}{}", arquivo.conteudo);
        gravar_arquivo_atomico(&caminho, &com_bom, None)?;
    }
    Ok(())
}

#[tauri::command]
fn ler_arquivo_de_caminho(caminho: String) -> Result<String, String> {
    fs::read_to_string(&caminho)
        .map_err(|e| format!("Não foi possível ler o arquivo {}: {e}", caminho))
}

#[tauri::command]
fn abrir_pasta_no_explorador(caminho: String) -> Result<(), String> {
    let alvo = Path::new(&caminho);
    fs::create_dir_all(alvo)
        .map_err(|e| format!("Não foi possível criar/abrir a pasta {}: {e}", alvo.display()))?;

    #[cfg(target_os = "windows")]
    let mut cmd = Command::new("explorer");
    #[cfg(target_os = "macos")]
    let mut cmd = Command::new("open");
    #[cfg(all(unix, not(target_os = "macos")))]
    let mut cmd = Command::new("xdg-open");

    cmd.arg(&caminho)
        .spawn()
        .map_err(|e| format!("Não foi possível abrir o explorador de arquivos: {e}"))?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            carregar_dados_disco,
            salvar_dados_disco,
            obter_status_desktop,
            definir_pasta_backup_automatico,
            executar_backup_automatico_agora,
            gravar_arquivo_em_caminho,
            gravar_csvs_em_pasta,
            ler_arquivo_de_caminho,
            abrir_pasta_no_explorador,
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar o aplicativo Controle de Cria");
}
