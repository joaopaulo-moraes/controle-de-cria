use chrono::Local;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;

pub const NOME_ARQUIVO_DADOS: &str = "dados-fazenda.json";
pub const NOME_ARQUIVO_ANTERIOR: &str = "dados-fazenda.anterior.json";
pub const NOME_ARQUIVO_CONFIG: &str = "config-desktop.json";
pub const NOME_PASTA_BACKUPS_INTERNOS: &str = "backups";
pub const NOME_SUBPASTA_BACKUP_NUVEM: &str = "Controle de Cria Backups";
pub const LIMITE_COPIAS_DATADAS: usize = 20;
const INTERVALO_MINIMO_BACKUP_NUVEM_MS: i64 = 60_000;

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct ConfigDesktop {
    pub pasta_backup_automatico: Option<String>,
    pub ultimo_backup_automatico_em: Option<i64>,
    pub ultimo_erro_backup: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct PastaNuvemSugerida {
    pub rotulo: String,
    pub caminho: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct StatusArmazenamentoDesktop {
    pub caminho_arquivo_dados: String,
    pub pasta_dados: String,
    pub pasta_backup_automatico: Option<String>,
    pub ultimo_backup_automatico_em: Option<i64>,
    pub ultimo_erro_backup: Option<String>,
    pub pastas_nuvem_sugeridas: Vec<PastaNuvemSugerida>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ArquivoTexto {
    pub nome: String,
    pub conteudo: String,
}

fn agora_ms() -> i64 {
    Local::now().timestamp_millis()
}

fn validar_json(conteudo: &str) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(conteudo)
        .map(|_| ())
        .map_err(|e| format!("Conteúdo JSON inválido: {e}"))
}

/// Grava um arquivo de forma segura contra queda de energia: escreve num
/// arquivo temporário, sincroniza no disco e só depois substitui o destino.
/// Quando `caminho_anterior` é informado e o destino já existe, preserva a
/// versão anterior antes de sobrescrever.
pub fn gravar_arquivo_atomico(
    caminho: &Path,
    conteudo: &str,
    caminho_anterior: Option<&Path>,
) -> Result<(), String> {
    if let Some(pai) = caminho.parent() {
        fs::create_dir_all(pai)
            .map_err(|e| format!("Não foi possível criar a pasta {}: {e}", pai.display()))?;
    }

    let nome_arquivo = caminho
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Nome de arquivo inválido.".to_string())?;
    let caminho_tmp = caminho.with_file_name(format!("{nome_arquivo}.tmp"));

    {
        let mut arquivo = File::create(&caminho_tmp)
            .map_err(|e| format!("Não foi possível criar arquivo temporário: {e}"))?;
        arquivo
            .write_all(conteudo.as_bytes())
            .map_err(|e| format!("Não foi possível gravar os dados no disco: {e}"))?;
        arquivo
            .sync_all()
            .map_err(|e| format!("Não foi possível confirmar a gravação no disco: {e}"))?;
    }

    if let Some(anterior) = caminho_anterior {
        if caminho.exists() {
            if let Some(pai_ant) = anterior.parent() {
                let _ = fs::create_dir_all(pai_ant);
            }
            let _ = fs::copy(caminho, anterior);
        }
    }

    let mut ultimo_erro = String::new();
    for tentativa in 0..3 {
        match fs::rename(&caminho_tmp, caminho) {
            Ok(()) => return Ok(()),
            Err(e) => {
                ultimo_erro = e.to_string();
                // No Windows (OneDrive / antivírus), rename sobre arquivo
                // existente ou momentaneamente travado pode falhar.
                if caminho.exists() {
                    let _ = fs::remove_file(caminho);
                    if fs::rename(&caminho_tmp, caminho).is_ok() {
                        return Ok(());
                    }
                }
                if tentativa < 2 {
                    thread::sleep(Duration::from_millis(80));
                }
            }
        }
    }

    // Último recurso: copiar do .tmp para o destino e remover o .tmp
    if fs::copy(&caminho_tmp, caminho).is_ok() {
        let _ = fs::remove_file(&caminho_tmp);
        return Ok(());
    }

    let _ = fs::remove_file(&caminho_tmp);
    Err(format!(
        "Não foi possível finalizar a gravação de {}: {ultimo_erro}",
        caminho.display()
    ))
}

fn ler_e_validar_json(caminho: &Path) -> Option<String> {
    let conteudo = fs::read_to_string(caminho).ok()?;
    if validar_json(&conteudo).is_ok() {
        Some(conteudo)
    } else {
        None
    }
}

/// Lê `dados-fazenda.json` validando que o JSON está íntegro. Se estiver
/// ausente ou corrompido, tenta recuperar automaticamente a partir de
/// `dados-fazenda.anterior.json`.
pub fn ler_dados_ou_anterior(pasta_dados: &Path) -> Result<Option<String>, String> {
    let principal = pasta_dados.join(NOME_ARQUIVO_DADOS);
    if let Some(conteudo) = ler_e_validar_json(&principal) {
        return Ok(Some(conteudo));
    }

    let anterior = pasta_dados.join(NOME_ARQUIVO_ANTERIOR);
    if let Some(conteudo) = ler_e_validar_json(&anterior) {
        return Ok(Some(conteudo));
    }

    Ok(None)
}

pub fn ler_config_desktop(pasta_dados: &Path) -> ConfigDesktop {
    let caminho = pasta_dados.join(NOME_ARQUIVO_CONFIG);
    fs::read_to_string(caminho)
        .ok()
        .and_then(|texto| serde_json::from_str::<ConfigDesktop>(&texto).ok())
        .unwrap_or_default()
}

pub fn salvar_config_desktop(pasta_dados: &Path, config: &ConfigDesktop) -> Result<(), String> {
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Falha ao preparar configuração local: {e}"))?;
    gravar_arquivo_atomico(&pasta_dados.join(NOME_ARQUIVO_CONFIG), &json, None)
}

fn eh_arquivo_copia_datada(nome: &str) -> bool {
    // Formato esperado: controle-de-cria-AAAA-MM-DD.json
    let Some(resto) = nome.strip_prefix("controle-de-cria-") else {
        return false;
    };
    let Some(data) = resto.strip_suffix(".json") else {
        return false;
    };
    let bytes = data.as_bytes();
    bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes
            .iter()
            .enumerate()
            .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
}

/// Salva `controle-de-cria-atual.json` e uma cópia datada do dia
/// (`controle-de-cria-AAAA-MM-DD.json`), mantendo apenas as `limite_arquivos`
/// cópias datadas mais recentes.
pub fn salvar_copia_datada(
    pasta_destino: &Path,
    conteudo: &str,
    limite_arquivos: usize,
) -> Result<(), String> {
    fs::create_dir_all(pasta_destino).map_err(|e| {
        format!(
            "Não foi possível criar/acessar a pasta {}: {e}",
            pasta_destino.display()
        )
    })?;

    let hoje = Local::now().format("%Y-%m-%d").to_string();
    let caminho_atual = pasta_destino.join("controle-de-cria-atual.json");
    let caminho_datado = pasta_destino.join(format!("controle-de-cria-{hoje}.json"));

    gravar_arquivo_atomico(&caminho_atual, conteudo, None)?;
    gravar_arquivo_atomico(&caminho_datado, conteudo, None)?;

    if limite_arquivos > 0 {
        let mut datados: Vec<String> = Vec::new();
        if let Ok(entradas) = fs::read_dir(pasta_destino) {
            for entrada in entradas.flatten() {
                if let Some(nome) = entrada.file_name().to_str() {
                    if eh_arquivo_copia_datada(nome) {
                        datados.push(nome.to_string());
                    }
                }
            }
        }
        datados.sort();
        if datados.len() > limite_arquivos {
            let remover = datados.len() - limite_arquivos;
            for nome in datados.into_iter().take(remover) {
                let _ = fs::remove_file(pasta_destino.join(nome));
            }
        }
    }

    Ok(())
}

/// Procura pastas comuns de OneDrive e Google Drive no computador e sugere
/// subpastas dedicadas (`Controle de Cria Backups`).
pub fn detectar_pastas_nuvem() -> Vec<PastaNuvemSugerida> {
    let mut candidatos: Vec<(&str, PathBuf)> = Vec::new();

    if let Some(val) = std::env::var_os("OneDriveConsumer") {
        candidatos.push(("OneDrive", PathBuf::from(val)));
    }
    if let Some(val) = std::env::var_os("OneDrive") {
        candidatos.push(("OneDrive", PathBuf::from(val)));
    }
    if let Some(perfil) = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")) {
        let base = PathBuf::from(perfil);
        candidatos.push(("OneDrive", base.join("OneDrive")));
        candidatos.push(("Google Drive", base.join("Google Drive")));
        candidatos.push(("Google Drive", base.join("Meu Drive")));
    }
    candidatos.push(("Google Drive", PathBuf::from(r"G:\Meu Drive")));
    candidatos.push(("Google Drive", PathBuf::from(r"G:\My Drive")));

    let mut vistos = HashSet::new();
    let mut sugestoes = Vec::new();

    for (rotulo, raiz) in candidatos {
        if raiz.exists() && raiz.is_dir() {
            let destino = raiz.join(NOME_SUBPASTA_BACKUP_NUVEM);
            let texto = destino.to_string_lossy().to_string();
            let chave = texto.to_lowercase();
            if vistos.insert(chave) {
                sugestoes.push(PastaNuvemSugerida {
                    rotulo: rotulo.to_string(),
                    caminho: texto,
                });
            }
        }
    }

    sugestoes
}

/// Salva o arquivo principal, uma cópia diária interna e (quando configurado e
/// respeitando o intervalo mínimo ou `forcar_backup_nuvem`) uma cópia na pasta
/// externa escolhida pelo usuário (ex.: OneDrive ou Google Drive).
pub fn salvar_dados_com_backup(
    pasta_dados: &Path,
    conteudo: &str,
    forcar_backup_nuvem: bool,
) -> Result<ConfigDesktop, String> {
    validar_json(conteudo)?;

    let principal = pasta_dados.join(NOME_ARQUIVO_DADOS);
    let anterior = pasta_dados.join(NOME_ARQUIVO_ANTERIOR);
    gravar_arquivo_atomico(&principal, conteudo, Some(&anterior))?;

    let pasta_backups_internos = pasta_dados.join(NOME_PASTA_BACKUPS_INTERNOS);
    let _ = salvar_copia_datada(&pasta_backups_internos, conteudo, LIMITE_COPIAS_DATADAS);

    let mut config = ler_config_desktop(pasta_dados);
    if let Some(pasta_externa) = config.pasta_backup_automatico.clone() {
        let agora = agora_ms();
        let passado_intervalo = match config.ultimo_backup_automatico_em {
            None => true,
            Some(ultimo) => agora - ultimo >= INTERVALO_MINIMO_BACKUP_NUVEM_MS,
        };

        if forcar_backup_nuvem || passado_intervalo {
            match salvar_copia_datada(Path::new(&pasta_externa), conteudo, LIMITE_COPIAS_DATADAS) {
                Ok(()) => {
                    config.ultimo_backup_automatico_em = Some(agora);
                    config.ultimo_erro_backup = None;
                }
                Err(erro) => {
                    config.ultimo_erro_backup = Some(erro);
                }
            }
            let _ = salvar_config_desktop(pasta_dados, &config);
        }
    }

    Ok(config)
}

pub fn montar_status(pasta_dados: &Path) -> StatusArmazenamentoDesktop {
    let config = ler_config_desktop(pasta_dados);
    let principal = pasta_dados.join(NOME_ARQUIVO_DADOS);
    StatusArmazenamentoDesktop {
        caminho_arquivo_dados: principal.to_string_lossy().to_string(),
        pasta_dados: pasta_dados.to_string_lossy().to_string(),
        pasta_backup_automatico: config.pasta_backup_automatico,
        ultimo_backup_automatico_em: config.ultimo_backup_automatico_em,
        ultimo_erro_backup: config.ultimo_erro_backup,
        pastas_nuvem_sugeridas: detectar_pastas_nuvem(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn criar_pasta_temp(sufixo: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let pasta = std::env::temp_dir().join(format!(
            "controle-de-cria-test-{sufixo}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&pasta).unwrap();
        pasta
    }

    #[test]
    fn gravacao_atomica_e_leitura_preserva_versao_anterior() {
        let pasta = criar_pasta_temp("atomica");
        let principal = pasta.join(NOME_ARQUIVO_DADOS);
        let anterior = pasta.join(NOME_ARQUIVO_ANTERIOR);

        gravar_arquivo_atomico(&principal, r#"{"versao":2,"animais":[]}"#, Some(&anterior)).unwrap();
        assert_eq!(
            ler_dados_ou_anterior(&pasta).unwrap().as_deref(),
            Some(r#"{"versao":2,"animais":[]}"#)
        );
        assert!(!anterior.exists());

        gravar_arquivo_atomico(
            &principal,
            r#"{"versao":2,"animais":[{"id":1}]}"#,
            Some(&anterior),
        )
        .unwrap();
        assert_eq!(
            fs::read_to_string(&principal).unwrap(),
            r#"{"versao":2,"animais":[{"id":1}]}"#
        );
        assert_eq!(
            fs::read_to_string(&anterior).unwrap(),
            r#"{"versao":2,"animais":[]}"#
        );

        let _ = fs::remove_dir_all(&pasta);
    }

    #[test]
    fn recupera_automaticamente_do_arquivo_anterior_quando_principal_corrompido() {
        let pasta = criar_pasta_temp("recuperacao");
        let principal = pasta.join(NOME_ARQUIVO_DADOS);
        let anterior = pasta.join(NOME_ARQUIVO_ANTERIOR);

        fs::write(&principal, "{json quebrado").unwrap();
        fs::write(&anterior, r#"{"versao":2,"animais":[{"id":42}]}"#).unwrap();

        assert_eq!(
            ler_dados_ou_anterior(&pasta).unwrap().as_deref(),
            Some(r#"{"versao":2,"animais":[{"id":42}]}"#)
        );

        let _ = fs::remove_dir_all(&pasta);
    }

    #[test]
    fn rejeita_json_invalido_sem_sobrescrever_arquivo_existente() {
        let pasta = criar_pasta_temp("invalido");
        let valido = r#"{"versao":2,"animais":[{"id":7}]}"#;
        salvar_dados_com_backup(&pasta, valido, false).unwrap();

        let erro = salvar_dados_com_backup(&pasta, "nao-eh-json", true);
        assert!(erro.is_err());
        assert_eq!(ler_dados_ou_anterior(&pasta).unwrap().as_deref(), Some(valido));

        let _ = fs::remove_dir_all(&pasta);
    }

    #[test]
    fn rotacao_de_copias_datadas_respeita_limite() {
        let pasta = criar_pasta_temp("rotacao");
        for dia in 1..=5 {
            fs::write(
                pasta.join(format!("controle-de-cria-2026-01-0{dia}.json")),
                "{}",
            )
            .unwrap();
        }
        // Arquivo com nome diferente nunca deve ser apagado
        fs::write(pasta.join("anotacao-pessoal.txt"), "manter").unwrap();

        salvar_copia_datada(&pasta, r#"{"ok":true}"#, 3).unwrap();

        let mut datados: Vec<String> = fs::read_dir(&pasta)
            .unwrap()
            .flatten()
            .filter_map(|e| e.file_name().to_str().map(String::from))
            .filter(|n| eh_arquivo_copia_datada(n))
            .collect();
        datados.sort();

        assert_eq!(datados.len(), 3);
        assert!(pasta.join("controle-de-cria-atual.json").exists());
        assert!(pasta.join("anotacao-pessoal.txt").exists());

        let _ = fs::remove_dir_all(&pasta);
    }

    #[test]
    fn salvar_dados_com_backup_atualiza_pasta_externa_e_config() {
        let pasta = criar_pasta_temp("externo");
        let pasta_nuvem = criar_pasta_temp("nuvem");
        let config_inicial = ConfigDesktop {
            pasta_backup_automatico: Some(pasta_nuvem.to_string_lossy().to_string()),
            ultimo_backup_automatico_em: None,
            ultimo_erro_backup: None,
        };
        salvar_config_desktop(&pasta, &config_inicial).unwrap();

        let config_final =
            salvar_dados_com_backup(&pasta, r#"{"versao":2,"animais":[]}"#, true).unwrap();
        assert!(config_final.ultimo_backup_automatico_em.is_some());
        assert!(config_final.ultimo_erro_backup.is_none());
        assert!(pasta_nuvem.join("controle-de-cria-atual.json").exists());

        let _ = fs::remove_dir_all(&pasta);
        let _ = fs::remove_dir_all(&pasta_nuvem);
    }
}
