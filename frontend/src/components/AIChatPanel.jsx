import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { FileText, LoaderCircle, MessageCircle, Paperclip, Send, Square, X } from 'lucide-react';
import './AIChatPanel.css';

const PROVIDERS_API = '/api/ai/assistant/providers';
const CHAT_API = '/api/ai/assistant/chat';
const CANCEL_API = '/api/ai/executor/requests';
const MAX_FILE_BYTES = 128 * 1024;
const MAX_FILES = 3;
const MAX_VISIBLE_MESSAGES = 60;
const MAX_HISTORY_MESSAGE_CHARS = 1200;
const DATA_CLASSES = [
  { value: 'personal', label: 'Pessoal' },
  { value: 'home', label: 'Residencial' },
  { value: 'operational', label: 'Operação' },
  { value: 'public', label: 'Público' },
  { value: 'synthetic', label: 'Sintético' },
  { value: 'camera', label: 'Câmeras' },
];

function requestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function errorMessage(error) {
  const detail = error.response?.data?.detail;
  return typeof detail === 'string' ? detail : detail?.message || 'O chat local não concluiu a solicitação.';
}

function citationUrl(source) {
  const path = String(source.path || '').split('/').map(encodeURIComponent).join('/');
  const lines = Number.isInteger(source.start_line) && Number.isInteger(source.end_line)
    ? `#L${source.start_line}-L${source.end_line}`
    : '';
  return `https://github.com/astec10/nivus-edge-node/blob/main/${path}${lines}`;
}

export default function AIChatPanel({ token, onOpenSettings }) {
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const [providers, setProviders] = useState([]);
  const [providerId, setProviderId] = useState('');
  const [dataClass, setDataClass] = useState('personal');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [readingFiles, setReadingFiles] = useState(false);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingMessage, setPendingMessage] = useState(null);
  const [stopping, setStopping] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const transcriptRef = useRef(null);
  const activeRequest = useRef(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    axios.get(PROVIDERS_API, { headers, signal: controller.signal, timeout: 10000 })
      .then(response => {
        if (!active) return;
        const ready = Array.isArray(response.data) ? response.data : [];
        setProviders(ready);
        setProviderId(current => ready.some(item => item.id === current) ? current : ready[0]?.id || '');
        setError('');
      })
      .catch(err => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => { if (active) setLoadingProviders(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [headers]);

  useEffect(() => () => {
    const request = activeRequest.current;
    if (!request) return;
    activeRequest.current = null;
    request.controller.abort();
    void axios.post(`${CANCEL_API}/${request.id}/cancel`, {}, { headers, timeout: 5000 }).catch(() => {});
  }, [headers]);

  useEffect(() => {
    if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [messages, busy]);

  const addFiles = async event => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length || activeRequest.current || readingFiles) return;
    if (attachments.length + selected.length > MAX_FILES) {
      setError(`Escolha no máximo ${MAX_FILES} arquivos por mensagem.`);
      return;
    }
    setReadingFiles(true);
    const names = new Set(attachments.map(item => item.filename));
    try {
      const additions = [];
      for (const file of selected) {
        const filename = file.name.trim();
        const hasControlCharacter = Array.from(filename).some(character => character.charCodeAt(0) < 32);
        if (!/\.(txt|md)$/i.test(filename) || filename.length > 120 || /[\\/]/.test(filename) || hasControlCharacter) {
          throw new Error('Selecione arquivos .txt ou .md com nomes simples de até 120 caracteres.');
        }
        if (names.has(filename)) throw new Error(`Já existe um anexo chamado ${filename}.`);
        if (file.size > MAX_FILE_BYTES) throw new Error(`${filename} excede o limite de 128 KiB.`);
        let content;
        try {
          content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        } catch {
          throw new Error(`Não foi possível ler ${filename} como texto UTF-8.`);
        }
        additions.push({ filename, content });
        names.add(filename);
      }
      setAttachments(current => [...current, ...additions]);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setReadingFiles(false);
    }
  };

  const removeAttachment = filename => setAttachments(current => current.filter(item => item.filename !== filename));

  const sendMessage = async event => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || !providerReady || activeRequest.current || readingFiles) return;
    if (new TextEncoder().encode(question).byteLength > 2000) {
      setError('A mensagem pode ter até 2.000 bytes em UTF-8. Reduza o texto e tente novamente.');
      return;
    }
    const id = requestId();
    const controller = new AbortController();
    const userMessage = {
      id,
      role: 'user',
      content: question,
      attachments: attachments.map(item => item.filename),
    };
    const previous = messages.slice(-6).map(({ role, content }) => ({
      role,
      content: Array.from(content).slice(0, MAX_HISTORY_MESSAGE_CHARS).join(''),
    }));
    activeRequest.current = { id, controller };
    setBusy(true);
    setPendingMessage(userMessage);
    setError('');
    setStatus('ianivus está processando a mensagem no Qwen local. Em hardware antigo, isso pode levar alguns segundos.');
    try {
      const response = await axios.post(CHAT_API, {
        request_id: id,
        provider_id: providerId,
        message: question,
        history: previous,
        data_class: dataClass,
        attachments: attachments.map(({ filename, content }) => ({ filename, content })),
      }, { headers, timeout: 210000, signal: controller.signal });
      if (activeRequest.current?.id !== id) return;
      const answer = response.data;
      if (answer.detail) {
        throw Object.assign(new Error(answer.detail.message), { chatError: answer.detail });
      }
      if (typeof answer.output !== 'string' || !answer.output.trim()) {
        throw new Error('O Qwen retornou uma resposta vazia; nenhuma nova chamada foi feita.');
      }
      setMessages(current => [...current, userMessage, {
        id: `${id}-answer`,
        role: 'assistant',
        content: answer.output,
        sources: answer.sources || [],
        attachmentsUsed: answer.attachments_used || [],
        model: answer.model,
        durationMs: answer.duration_ms,
      }].slice(-MAX_VISIBLE_MESSAGES));
      setDraft('');
      setAttachments([]);
      setStatus(`Resposta local recebida de ${answer.assistant || 'ianivus'} · ${(answer.duration_ms / 1000).toFixed(1)} s.`);
    } catch (err) {
      if (activeRequest.current?.id !== id) return;
      if ((err.chatError || err.response?.data?.detail)?.code === 'cancelled') {
        setStatus('Solicitação cancelada. Mensagem e anexos continuam no campo de edição.');
      } else {
        setError(err.chatError?.message || errorMessage(err));
        setStatus('Sua mensagem e os anexos selecionados continuam disponíveis para edição.');
      }
    } finally {
      if (activeRequest.current?.id === id) {
        activeRequest.current = null;
        setBusy(false);
        setStopping(false);
        setPendingMessage(null);
      }
    }
  };

  const cancelResponse = async () => {
    const id = activeRequest.current?.id;
    if (!id || stopping) return;
    setStopping(true);
    setStatus('Enviando pedido de cancelamento ao executor local…');
    try {
      await axios.post(`${CANCEL_API}/${encodeURIComponent(id)}/cancel`, {}, { headers, timeout: 8000 });
      if (activeRequest.current?.id === id) setStatus('Cancelamento solicitado ao executor.');
    } catch (err) {
      if (activeRequest.current?.id === id) {
        setStopping(false);
        setStatus(errorMessage(err));
      }
    }
  };

  const startNewChat = () => {
    if (busy || readingFiles) return;
    setMessages([]);
    setDraft('');
    setAttachments([]);
    setError('');
    setStatus('Nova conversa iniciada. O histórico anterior foi removido da memória desta aba.');
  };

  const selectedProvider = providers.find(item => item.id === providerId);
  const allowedDataClasses = DATA_CLASSES.filter(item => selectedProvider?.allowed_data_classes?.includes(item.value));
  const providerReady = Boolean(selectedProvider && allowedDataClasses.some(item => item.value === dataClass));
  const visibleMessages = pendingMessage ? [...messages, pendingMessage] : messages;
  const settingsLocked = busy || readingFiles || Boolean(messages.length);

  return (
    <main className="dashboard-content ai-chat-panel" aria-labelledby="ai-chat-title">
      <section className="dashboard-section ai-chat-panel__section">
        <header className="ai-chat-panel__header">
          <div>
            <h2 id="ai-chat-title"><MessageCircle size={19} aria-hidden="true" /> Assistente IA · ianivus</h2>
            <p>Conversa com Qwen3.5-0.8B no notebook, pela API autenticada. Não há envio para provedores de nuvem.</p>
          </div>
          <button type="button" className="time-sync-editor-toggle" disabled={busy || readingFiles || !(messages.length || draft || attachments.length)} onClick={startNewChat}>
            Nova conversa
          </button>
        </header>

        <div className="ai-chat-panel__settings">
          {loadingProviders ? (
            <p role="status"><LoaderCircle size={15} className="ai-chat-spin" aria-hidden="true" /> Procurando o perfil local habilitado…</p>
          ) : selectedProvider ? (
            <>
              <label>
                <span>Modelo local</span>
                <select value={providerId} disabled={settingsLocked} onChange={event => setProviderId(event.target.value)}>
                  {providers.map(item => <option value={item.id} key={item.id}>ianivus · {item.model}</option>)}
                </select>
              </label>
              <label>
                <span>Classificação da conversa</span>
                <select value={providerReady ? dataClass : ''} disabled={settingsLocked} onChange={event => setDataClass(event.target.value)}>
                  <option value="" disabled>Selecione a classificação</option>
                  {allowedDataClasses.map(item => <option value={item.value} key={item.value}>{item.label}</option>)}
                </select>
              </label>
              {messages.length > 0 && <small>Use Nova conversa para mudar a classificação ou o modelo.</small>}
            </>
          ) : (
            <div className="ai-chat-panel__not-ready" role="status">
              <p>Perfil ianivus ainda não está pronto. Em Configuração → Provedores de IA, cadastre <strong>llama.cpp local</strong>, modelo <code>nivus-local-qwen3.5-0.8b</code>, permita a classificação desejada, teste a conexão e habilite o perfil.</p>
              <button type="button" className="time-sync-editor-toggle" onClick={onOpenSettings}>Abrir configuração</button>
            </div>
          )}
        </div>

        <div className="ai-chat-panel__transcript" role="log" aria-label="Mensagens da conversa com ianivus" aria-live="polite" ref={transcriptRef}>
          {!visibleMessages.length && (
            <div className="ai-chat-panel__empty">
              <MessageCircle size={28} aria-hidden="true" />
              <p>Converse com o modelo local sobre o Nivus. As fontes públicas relevantes do projeto aparecem junto da resposta.</p>
            </div>
          )}
          {visibleMessages.map(message => (
            <article className={`ai-chat-message ai-chat-message--${message.role}`} key={message.id}>
              <strong>{message.role === 'assistant' ? 'ianivus · Qwen local' : 'Você'}</strong>
              <p>{message.content}</p>
              {message.attachments?.length > 0 && <small>Anexos enviados somente para esta chamada: {message.attachments.join(', ')}</small>}
              {message.role === 'assistant' && message.sources?.length > 0 && (
                <div className="ai-chat-message__sources">
                  <strong>Fontes locais</strong>
                  <ul>
                    {message.sources.map(source => (
                      <li key={`${source.path}-${source.start_line}`}>
                        <a href={citationUrl(source)} target="_blank" rel="noreferrer">{source.path} · linhas {source.start_line}–{source.end_line}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {message.role === 'assistant' && message.attachmentsUsed?.length > 0 && (
                <small>Excerto usado de: {message.attachmentsUsed.join(', ')}</small>
              )}
              {message.role === 'assistant' && message.durationMs && (
                <small>Modelo: {message.model} · {(message.durationMs / 1000).toFixed(1)} s</small>
              )}
            </article>
          ))}
          {busy && <p className="ai-chat-panel__thinking" role="status"><LoaderCircle size={16} className="ai-chat-spin" aria-hidden="true" /> O Qwen está gerando a resposta local…</p>}
        </div>

        <form className="ai-chat-panel__composer" onSubmit={sendMessage}>
          <label className="ai-chat-panel__input-label" htmlFor="ai-chat-message">Mensagem para ianivus</label>
          <textarea
            id="ai-chat-message"
            value={draft}
            maxLength={2000}
            rows={3}
            disabled={busy || !providerReady}
            onChange={event => setDraft(event.target.value)}
            placeholder="Escreva sua pergunta…"
          />
          <div className="ai-chat-panel__composer-actions">
            <div className="ai-chat-panel__file-actions">
              <input ref={fileInputRef} type="file" accept=".txt,.md,text/plain,text/markdown" multiple onChange={addFiles} hidden />
              <button type="button" className="time-sync-editor-toggle" disabled={busy || readingFiles || !providerReady || attachments.length >= MAX_FILES} onClick={() => fileInputRef.current?.click()}>
                <Paperclip size={15} aria-hidden="true" /> Anexar TXT/MD
              </button>
              {attachments.map(file => (
                <span className="ai-chat-panel__file-chip" key={file.filename}>
                  <FileText size={13} aria-hidden="true" /> {file.filename}
                  <button type="button" aria-label={`Remover ${file.filename}`} disabled={busy || readingFiles} onClick={() => removeAttachment(file.filename)}><X size={13} aria-hidden="true" /></button>
                </span>
              ))}
            </div>
            <div className="ai-chat-panel__send-actions">
              {busy && <button type="button" className="ai-chat-panel__cancel" disabled={stopping} onClick={cancelResponse}><Square size={14} aria-hidden="true" /> Parar</button>}
              <button type="submit" className="maintenance-toggle" disabled={busy || readingFiles || !providerReady || !draft.trim()}>
                <Send size={15} aria-hidden="true" /> Enviar
              </button>
            </div>
          </div>
          <p className="ai-chat-panel__privacy">Histórico e anexos ficam apenas na memória desta aba. O executor registra metadados técnicos, sem guardar o prompt nem a resposta.</p>
        </form>
        {error && <p className="ai-chat-panel__error" role="alert">{error}</p>}
        <p className="ai-chat-panel__status" role="status" aria-live="polite">{status}</p>
      </section>
    </main>
  );
}
