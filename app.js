const POLLINATIONS_ENDPOINT = 'https://gen.pollinations.ai/v1/chat/completions';
const POLLINATIONS_MODELS = [
  'openai/gpt-6-luna',
  'deepseek/deepseek-v4.1-flash',
  'z-ai/glm-5.3-flash',
  'openai/gpt-5.4-nano'
];
let activeModel = POLLINATIONS_MODELS[0];
const HISTORY_KEY = 'lenslearn_journal_v1';
const LANG_KEY = 'lenslearn_lang_v1';

const I18N = {
  en: {
    subtitle: 'Point & learn with AI',
    journal: 'Journal',
    placeholderTitle: 'Ready to explore the world',
    placeholderDesc:
      'Allow camera access or upload any photo to identify plants, rocks, landmarks, gadgets, or text in seconds.',
    enableCamera: 'Enable Camera',
    uploadPhoto: 'Upload Photo',
    authDisconnected: 'Connect your Pollinations account at the top right to analyze scenes.',
    authConnected: 'Pollinations connected — point & tap the shutter!',
    lensGeneral: 'Explore All',
    lensNature: 'Nature & Geology',
    lensScience: 'How It Works',
    lensHistory: 'History & Culture',
    lensTranslate: 'Read & Translate',
    chipFun: 'Fun fact',
    chipOrigin: 'Where does it come from?',
    chipSimple: 'Explain simply',
    customPlaceholder: 'Optional: ask something specific about what you see...',
    followupPlaceholder: 'Ask a follow-up question...',
    askBtn: 'Ask',
    analyzing: 'Analyzing scene...',
    lookingClosely: 'Looking closely at your image...',
    needConnect: 'Please click "Connect" in the top-right corner first so LensLearn can analyze your photo using your Pollinations balance.',
    needPhoto: 'Enable your camera or upload a photo first!',
    emptyJournal: 'No discoveries yet. Snap a photo to build your learning journal!',
    copyTitle: 'Copy discovery',
    copiedTitle: 'Copied!',
    speakTitle: 'Listen aloud',
    stopSpeakTitle: 'Stop audio',
    retakeTitle: 'New photo'
  },
  pt: {
    subtitle: 'Aponte e aprenda com IA',
    journal: 'Diário',
    placeholderTitle: 'Pronto para explorar o mundo',
    placeholderDesc:
      'Ative a câmera ou envie qualquer foto para identificar plantas, rochas, monumentos, objetos ou textos em segundos.',
    enableCamera: 'Ativar Câmera',
    uploadPhoto: 'Enviar Foto',
    authDisconnected: 'Conecte sua conta Pollinations no canto superior direito para analisar.',
    authConnected: 'Pollinations conectado — aponte e toque no botão!',
    lensGeneral: 'Explorar Tudo',
    lensNature: 'Natureza & Geologia',
    lensScience: 'Como Funciona',
    lensHistory: 'História & Cultura',
    lensTranslate: 'Ler & Traduzir',
    chipFun: 'Curiosidade',
    chipOrigin: 'Qual a origem?',
    chipSimple: 'Explique simples',
    customPlaceholder: 'Opcional: pergunte algo específico sobre a cena...',
    followupPlaceholder: 'Faça uma pergunta de acompanhamento...',
    askBtn: 'Perguntar',
    analyzing: 'Analisando cena...',
    lookingClosely: 'Observando a imagem com atenção...',
    needConnect: 'Clique em "Connect" no canto superior direito primeiro para analisar com seu saldo Pollinations.',
    needPhoto: 'Ative a câmera ou envie uma foto primeiro!',
    emptyJournal: 'Nenhuma descoberta ainda. Tire uma foto para montar seu diário!',
    copyTitle: 'Copiar descoberta',
    copiedTitle: 'Copiado!',
    speakTitle: 'Ouvir em voz alta',
    stopSpeakTitle: 'Parar áudio',
    retakeTitle: 'Nova foto'
  }
};

const LENS_PROMPTS = {
  general:
    'Identify the main subject in the image, explain what it is clearly, and share 2 interesting facts.',
  nature:
    'Act as a field naturalist and geologist. Identify the plant, animal, rock, mineral, cloud, or landscape feature shown, explain how it forms or lives, and share 1 ecological or geological insight.',
  science:
    'Act as an engineering and physics educator. Identify the object or mechanism, explain how it works step by step in simple terms, and mention the key scientific principle behind it.',
  history:
    'Act as a museum curator and historian. Identify the landmark, artwork, book, or cultural artifact, explain its historical context or style, and share 1 memorable story about it.',
  translate:
    'Read any visible text, sign, label, or symbol in the image. Transcribe it, translate it if needed, and explain its meaning or purpose.'
};

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'pt') return saved;
  } catch {
    // ignore storage errors
  }
  const navLang = (navigator.language || '').toLowerCase();
  return navLang.startsWith('pt') ? 'pt' : 'en';
}

let currentLang = detectInitialLang();
let activeLens = 'general';
let currentStream = null;
let facingMode = 'environment';
let lastCapturedDataUrl = null;
let lastAnswerText = '';
let isSpeaking = false;
let conversationHistory = [];

const videoEl = document.getElementById('camera-video');
const previewEl = document.getElementById('captured-preview');
const canvasEl = document.getElementById('capture-canvas');
const placeholderEl = document.getElementById('camera-placeholder');
const authBannerEl = document.getElementById('auth-banner');
const authBannerTextEl = document.getElementById('auth-banner-text');
const polliConnectEl = document.getElementById('polli-connect-btn');
const customInputEl = document.getElementById('custom-question-input');
const resultSheetEl = document.getElementById('result-sheet');
const resultTitleEl = document.getElementById('result-title');
const resultLensTagEl = document.getElementById('result-lens-tag');
const resultBodyEl = document.getElementById('result-body');
const followupWrapEl = document.getElementById('followup-wrap');
const followupInputEl = document.getElementById('followup-input');
const historySheetEl = document.getElementById('history-sheet');
const historyListEl = document.getElementById('history-list');
const copyBtnEl = document.getElementById('copy-btn');
const speakBtnEl = document.getElementById('speak-btn');
const retakeBtnEl = document.getElementById('retake-btn');
const activeModelLabelEl = document.getElementById('active-model-label');

function getPolliApiKey() {
  return polliConnectEl && typeof polliConnectEl.apiKey === 'string' && polliConnectEl.apiKey.trim()
    ? polliConnectEl.apiKey.trim()
    : null;
}

function getLensLabel(lensKey) {
  const chip = document.querySelector(`.lens-chip[data-lens="${lensKey}"]`);
  return chip ? chip.textContent.trim() : lensKey;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(escapedLine) {
  return escapedLine
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function renderFormattedMarkdown(targetEl, markdownText) {
  const lines = String(markdownText || '').split('\n');
  const htmlParts = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${formatInlineMarkdown(escapeHtml(bulletMatch[1]))}</li>`);
    } else {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      htmlParts.push(`<p>${formatInlineMarkdown(escapeHtml(line))}</p>`);
    }
  }

  if (inList) {
    htmlParts.push('</ul>');
  }

  targetEl.innerHTML = htmlParts.join('');
}

function stopSpeaking() {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  isSpeaking = false;
  if (speakBtnEl) {
    speakBtnEl.textContent = '🔊';
    speakBtnEl.classList.remove('active');
    speakBtnEl.title = I18N[currentLang].speakTitle;
  }
}

function updateAuthUI() {
  const connected = Boolean(getPolliApiKey());
  authBannerEl.classList.toggle('connected', connected);
  authBannerEl.classList.toggle('disconnected', !connected);
  authBannerTextEl.textContent = connected
    ? I18N[currentLang].authConnected
    : I18N[currentLang].authDisconnected;
}

function applyLanguage() {
  const t = I18N[currentLang];
  document.documentElement.lang = currentLang === 'pt' ? 'pt-BR' : 'en';
  document.getElementById('subtitle-text').textContent = t.subtitle;
  document.getElementById('history-btn-label').textContent = t.journal;
  document.getElementById('placeholder-title').textContent = t.placeholderTitle;
  document.getElementById('placeholder-desc').textContent = t.placeholderDesc;
  document.getElementById('enable-camera-btn').textContent = t.enableCamera;
  document.getElementById('upload-label-start').textContent = t.uploadPhoto;
  customInputEl.placeholder = t.customPlaceholder;
  followupInputEl.placeholder = t.followupPlaceholder;
  document.getElementById('followup-send-btn').textContent = t.askBtn;
  document.getElementById('journal-heading').textContent = t.journal;
  document.getElementById('lang-toggle-btn').textContent = currentLang === 'en' ? '🇺🇸 EN' : '🇧🇷 PT';
  copyBtnEl.title = t.copyTitle;
  speakBtnEl.title = isSpeaking ? t.stopSpeakTitle : t.speakTitle;
  retakeBtnEl.title = t.retakeTitle;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && t[key]) {
      el.textContent = t[key];
    }
  });

  updateAuthUI();
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return;
  }
  stopCamera();
  try {
    currentStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    videoEl.srcObject = currentStream;
    previewEl.classList.add('hidden');
    videoEl.classList.remove('hidden');
    placeholderEl.classList.add('hidden');
  } catch {
    placeholderEl.classList.remove('hidden');
  }
}

function stopCamera() {
  if (currentStream) {
    currentStream.getTracks().forEach((track) => track.stop());
    currentStream = null;
  }
}

function captureFromVideo() {
  if (!currentStream || videoEl.videoWidth === 0) {
    return null;
  }
  const maxSide = 1024;
  const scale = Math.min(1, maxSide / Math.max(videoEl.videoWidth, videoEl.videoHeight));
  const w = Math.max(1, Math.round(videoEl.videoWidth * scale));
  const h = Math.max(1, Math.round(videoEl.videoHeight * scale));
  canvasEl.width = w;
  canvasEl.height = h;
  const ctx = canvasEl.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(videoEl, 0, 0, w, h);
  return canvasEl.toDataURL('image/jpeg', 0.82);
}

function resizeDataUrl(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxSide = 1024;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      canvasEl.width = w;
      canvasEl.height = h;
      const ctx = canvasEl.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvasEl.toDataURL('image/jpeg', 0.82));
    };
    img.src = dataUrl;
  });
}

async function callPollinationsVision(messages) {
  const apiKey = getPolliApiKey();
  if (!apiKey) {
    throw new Error(I18N[currentLang].needConnect);
  }

  let lastError = 'Pollinations request failed.';
  const candidates = [activeModel, ...POLLINATIONS_MODELS.filter((m) => m !== activeModel)];

  for (const model of candidates) {
    const response = await fetch(POLLINATIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        max_tokens: 450,
        messages
      })
    });

    if (response.ok) {
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (content) {
        activeModel = model;
        if (activeModelLabelEl) {
          activeModelLabelEl.textContent = activeModel;
        }
        return content;
      }
      lastError = 'Empty response from Pollinations.';
      continue;
    }

    let errMsg = `HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) errMsg = errJson.error.message;
    } catch {
      // keep HTTP error
    }
    lastError = errMsg;

    // Fallback to next vision model on paid-balance / quota / transient model errors
    const shouldFallback =
      response.status === 402 ||
      response.status === 403 ||
      response.status >= 500 ||
      /paid balance|quest balance|model/i.test(errMsg);
    if (!shouldFallback) {
      throw new Error(errMsg);
    }
  }

  throw new Error(lastError);
}

function parseHeadlineAndBody(text) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { title: 'Discovery', body: text };
  const first = lines[0].replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
  if (first.length <= 65 && lines.length > 1) {
    return { title: first, body: lines.slice(1).join('\n').trim() };
  }
  return { title: I18N[currentLang][`lens${activeLens[0].toUpperCase()}${activeLens.slice(1)}`] || 'Discovery', body: text };
}

function saveToJournal(imageDataUrl, title, text, lens) {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({
      id: Date.now(),
      imageDataUrl,
      title,
      text,
      lens,
      createdAt: new Date().toISOString()
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
}

function formatJournalDate(isoDate) {
  if (!isoDate) return '';
  try {
    const locale = currentLang === 'pt' ? 'pt-BR' : 'en-US';
    return new Date(isoDate).toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return '';
  }
}

function renderJournal() {
  historyListEl.innerHTML = '';
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    list = [];
  }
  if (!Array.isArray(list) || list.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'credit-note';
    empty.textContent = I18N[currentLang].emptyJournal;
    historyListEl.appendChild(empty);
    return;
  }

  for (const item of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-card';

    const img = document.createElement('img');
    img.src = item.imageDataUrl;
    img.alt = item.title;

    const info = document.createElement('div');
    info.className = 'history-card-info';

    const meta = document.createElement('div');
    meta.className = 'history-card-meta';
    const lensSpan = document.createElement('span');
    lensSpan.textContent = getLensLabel(item.lens || 'general');
    const dateSpan = document.createElement('span');
    dateSpan.className = 'history-card-date';
    dateSpan.textContent = formatJournalDate(item.createdAt);
    meta.appendChild(lensSpan);
    meta.appendChild(dateSpan);

    const strong = document.createElement('strong');
    strong.textContent = item.title;
    const p = document.createElement('p');
    p.textContent = item.text;

    info.appendChild(meta);
    info.appendChild(strong);
    info.appendChild(p);
    btn.appendChild(img);
    btn.appendChild(info);

    btn.addEventListener('click', () => {
      stopSpeaking();
      historySheetEl.classList.add('hidden');
      const itemLens = item.lens || 'general';
      lastCapturedDataUrl = item.imageDataUrl;
      previewEl.src = item.imageDataUrl;
      previewEl.classList.remove('hidden');
      placeholderEl.classList.add('hidden');
      resultLensTagEl.textContent = getLensLabel(itemLens);
      resultTitleEl.textContent = item.title;
      resultBodyEl.classList.remove('error');
      renderFormattedMarkdown(resultBodyEl, item.text);
      lastAnswerText = `${item.title}. ${item.text}`;

      // Restore conversation context so follow-up questions work on saved discoveries
      conversationHistory = [
        {
          role: 'user',
          content: [
            { type: 'text', text: LENS_PROMPTS[itemLens] || LENS_PROMPTS.general },
            { type: 'image_url', image_url: { url: item.imageDataUrl } }
          ]
        },
        {
          role: 'assistant',
          content: `${item.title}\n${item.text}`
        }
      ];

      followupWrapEl.classList.remove('hidden');
      resultSheetEl.classList.remove('hidden');
    });

    historyListEl.appendChild(btn);
  }
}

async function analyzeScene(imageDataUrl) {
  stopSpeaking();
  const t = I18N[currentLang];
  resultLensTagEl.textContent = getLensLabel(activeLens);
  resultTitleEl.textContent = t.analyzing;
  resultBodyEl.classList.remove('error');
  resultBodyEl.innerHTML = `<div class="loading-pulse">${t.lookingClosely}</div>`;
  followupWrapEl.classList.add('hidden');
  resultSheetEl.classList.remove('hidden');

  const langInstruction =
    currentLang === 'pt'
      ? 'Respond in Brazilian Portuguese.'
      : 'Respond in clear, engaging English.';
  const customQ = customInputEl.value.trim();
  const userInstruction = [
    LENS_PROMPTS[activeLens],
    customQ ? `User's specific question: ${customQ}` : '',
    'Start with a short title on the first line (max 6 words), followed by a concise, educational explanation.',
    langInstruction
  ]
    .filter(Boolean)
    .join(' ');

  conversationHistory = [
    {
      role: 'user',
      content: [
        { type: 'text', text: userInstruction },
        { type: 'image_url', image_url: { url: imageDataUrl } }
      ]
    }
  ];

  try {
    const reply = await callPollinationsVision(conversationHistory);
    conversationHistory.push({ role: 'assistant', content: reply });
    const parsed = parseHeadlineAndBody(reply);
    resultTitleEl.textContent = parsed.title;
    renderFormattedMarkdown(resultBodyEl, parsed.body);
    lastAnswerText = `${parsed.title}. ${parsed.body}`;
    followupWrapEl.classList.remove('hidden');
    saveToJournal(imageDataUrl, parsed.title, parsed.body, activeLens);
  } catch (err) {
    resultTitleEl.textContent = 'Pollinations.ai';
    resultBodyEl.classList.add('error');
    resultBodyEl.textContent = err instanceof Error ? err.message : String(err);
  }
}

async function askFollowUp(question) {
  const q = question.trim();
  if (!q || conversationHistory.length === 0) return;

  stopSpeaking();
  const langInstruction = currentLang === 'pt' ? 'Respond in Brazilian Portuguese.' : 'Respond in English.';
  conversationHistory.push({ role: 'user', content: `${q} (${langInstruction})` });

  resultBodyEl.classList.remove('error');
  resultBodyEl.innerHTML = `<div class="loading-pulse">${I18N[currentLang].lookingClosely}</div>`;

  try {
    const reply = await callPollinationsVision(conversationHistory);
    conversationHistory.push({ role: 'assistant', content: reply });
    renderFormattedMarkdown(resultBodyEl, reply);
    lastAnswerText = reply;
    followupInputEl.value = '';
  } catch (err) {
    resultBodyEl.classList.add('error');
    resultBodyEl.textContent = err instanceof Error ? err.message : String(err);
  }
}

function triggerCapture() {
  const frame = captureFromVideo() || lastCapturedDataUrl;
  if (!frame) {
    resultTitleEl.textContent = 'LensLearn';
    resultBodyEl.classList.add('error');
    resultBodyEl.textContent = I18N[currentLang].needPhoto;
    resultSheetEl.classList.remove('hidden');
    return;
  }
  lastCapturedDataUrl = frame;
  previewEl.src = frame;
  previewEl.classList.remove('hidden');
  void analyzeScene(frame);
}

// Event Listeners
document.getElementById('enable-camera-btn').addEventListener('click', () => {
  void startCamera();
});

document.getElementById('flip-camera-btn').addEventListener('click', () => {
  facingMode = facingMode === 'environment' ? 'user' : 'environment';
  void startCamera();
});

document.getElementById('file-upload-input').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    const resized = await resizeDataUrl(String(reader.result));
    lastCapturedDataUrl = resized;
    previewEl.src = resized;
    previewEl.classList.remove('hidden');
    videoEl.classList.add('hidden');
    placeholderEl.classList.add('hidden');
    void analyzeScene(resized);
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});

document.getElementById('shutter-btn').addEventListener('click', triggerCapture);

customInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    triggerCapture();
  }
});

retakeBtnEl.addEventListener('click', () => {
  stopSpeaking();
  resultSheetEl.classList.add('hidden');
  if (currentStream) {
    previewEl.classList.add('hidden');
    videoEl.classList.remove('hidden');
  }
});

copyBtnEl.addEventListener('click', async () => {
  if (!lastAnswerText) return;
  try {
    await navigator.clipboard.writeText(lastAnswerText);
    copyBtnEl.textContent = '✓';
    copyBtnEl.classList.add('active');
    copyBtnEl.title = I18N[currentLang].copiedTitle;
    window.setTimeout(() => {
      copyBtnEl.textContent = '📋';
      copyBtnEl.classList.remove('active');
      copyBtnEl.title = I18N[currentLang].copyTitle;
    }, 1600);
  } catch {
    // clipboard unavailable
  }
});

speakBtnEl.addEventListener('click', () => {
  if (!window.speechSynthesis || !lastAnswerText) return;
  if (isSpeaking) {
    stopSpeaking();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(lastAnswerText);
  utter.lang = currentLang === 'pt' ? 'pt-BR' : 'en-US';
  utter.onend = stopSpeaking;
  utter.onerror = stopSpeaking;
  isSpeaking = true;
  speakBtnEl.textContent = '⏹️';
  speakBtnEl.classList.add('active');
  speakBtnEl.title = I18N[currentLang].stopSpeakTitle;
  window.speechSynthesis.speak(utter);
});

document.querySelectorAll('.lens-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.lens-chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    activeLens = chip.getAttribute('data-lens') || 'general';
  });
});

document.querySelectorAll('[data-followup]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.getAttribute('data-followup');
    const prompts = {
      fun: currentLang === 'pt' ? 'Me conte uma curiosidade surpreendente sobre isso.' : 'Tell me one surprising fun fact about this.',
      origin: currentLang === 'pt' ? 'Qual é a origem ou história disso?' : 'Where does this come from or how was it formed?',
      simple: currentLang === 'pt' ? 'Explique isso de forma bem simples.' : 'Explain this in very simple terms.'
    };
    void askFollowUp(prompts[kind] || prompts.fun);
  });
});

document.getElementById('followup-send-btn').addEventListener('click', () => {
  void askFollowUp(followupInputEl.value);
});

followupInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    void askFollowUp(followupInputEl.value);
  }
});

document.getElementById('lang-toggle-btn').addEventListener('click', () => {
  currentLang = currentLang === 'en' ? 'pt' : 'en';
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch {
    // ignore storage errors
  }
  applyLanguage();
  if (!historySheetEl.classList.contains('hidden')) {
    renderJournal();
  }
});

document.getElementById('history-toggle-btn').addEventListener('click', () => {
  renderJournal();
  historySheetEl.classList.remove('hidden');
});

document.getElementById('close-history-btn').addEventListener('click', () => {
  historySheetEl.classList.add('hidden');
});

document.getElementById('clear-history-btn').addEventListener('click', () => {
  localStorage.removeItem(HISTORY_KEY);
  renderJournal();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!historySheetEl.classList.contains('hidden')) {
    historySheetEl.classList.add('hidden');
  } else if (!resultSheetEl.classList.contains('hidden')) {
    retakeBtnEl.click();
  }
});

if (polliConnectEl) {
  polliConnectEl.addEventListener('change', updateAuthUI);
  window.setTimeout(updateAuthUI, 400);
}

applyLanguage();
