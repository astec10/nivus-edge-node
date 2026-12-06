# Chat local ianivus

O chat é uma interface administrativa para conversar com o Qwen3.5-0.8B. O navegador envia mensagens à API Nivus, que usa o executor de inferência e o endpoint interno `http://llama-cpp:9931/v1`.

## Preparar o perfil local

O serviço `llama.cpp` é instalado à parte. Ele deve estar acessível à API pela rede interna `web_private` do Compose, usando o alias `llama-cpp`. Mantenha a porta 9931 acessível somente nessa rede. Consulte [a configuração do provedor](AI_PROVIDER_CONNECTORS.md).

1. Entre como administrador e abra **Configuração → Provedores de IA**.
2. Crie o perfil predefinido **llama.cpp local**.
3. Use o modelo `nivus-local-qwen3.5-0.8b`, timeout de 180 segundos para o Celeron e marque somente as classes de dados que você aceita enviar ao modelo local.
4. Teste a conexão e habilite o perfil. O cadastro antigo **Ollama local** é outro protocolo/serviço e não será selecionado pelo chat.
5. Abra a aba **Assistente IA**. O perfil aparece como `ianivus` somente quando está testado e habilitado.

O chat exige uma classificação permitida pelo perfil e mantém a mesma classificação e o mesmo modelo até iniciar uma nova conversa. A execução fica no Qwen local.

## Limites e privacidade

- O histórico fica na memória do navegador enquanto a aba do assistente está aberta. **Nova conversa** limpa o histórico, o rascunho e os anexos.
- Cada pergunta tem até 2.000 bytes em UTF-8. A API considera até seis mensagens anteriores e envia até 3.000 bytes de prompt ao Qwen.
- A saída tem até 64 tokens. Para esse modelo, o executor desativa o raciocínio explícito no corpo da chamada e no template. O executor aceita uma inferência local por vez para preservar os recursos do notebook.
- Até três arquivos `.txt` ou `.md` de 128 KiB cada podem ser anexados. O conteúdo fica em memória no navegador e no pedido em trânsito. O backend extrai trechos curtos relacionados à pergunta e não persiste o arquivo.
- A API e o executor registram metadados técnicos e resultado da chamada, mas não o prompt nem a resposta. Texto do modelo é exibido como texto e nunca executado como comando ou ação.
- O botão **Parar** envia o cancelamento ao executor. A interface confirma a solicitação e aguarda a resposta do serviço.
- O chat busca somente em `docs/` e `knowledge/` empacotados na imagem da API. Cada trecho mostra o caminho e as linhas para abrir a fonte pública no GitHub.

## Verificações e limites conhecidos

Os testes automatizados usam perfis e documentos sintéticos. Para validar uma implantação, confirme `401` sem sessão, `403` com um usuário leitor, uma resposta sintética não vazia com o alias `nivus-local-qwen3.5-0.8b` pela Dashboard e a continuidade da coleta. Confirme também o cancelamento e a troca para uma nova conversa.

Durante a inferência a API envia separadores em branco a cada oito segundos para manter a conexão com o proxy. Ao final entrega um objeto JSON com a resposta ou um erro do provedor. A autenticação e a validação do pedido continuam usando os códigos HTTP usuais. Num Celeron antigo, prefira uma pergunta curta no primeiro teste.

Esta etapa cobre o chat local, citações de documentação e anexos locais. Pesquisa web, consulta pública ao GitHub e SearXNG continuam fora desta entrega e não são chamados pelo chat.
