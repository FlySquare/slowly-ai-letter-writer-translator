const STORAGE_KEYS = {
  PROVIDER: 'ai_provider',
  OPENAI_KEY: 'openai_api_key',
  OPENAI_MODEL: 'openai_model',
  GEMINI_KEY: 'gemini_api_key',
  GEMINI_MODEL: 'gemini_model',
  SYSTEM_PROMPT: 'system_prompt',
  LANGUAGE_PREF: 'language_pref',
};

// ---- DOM refs ----
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');
const providerBtns = document.querySelectorAll('.provider-btn');
const settingsOpenAI = document.getElementById('settings-openai');
const settingsGemini = document.getElementById('settings-gemini');

const openaiKeyInput = document.getElementById('openai-key');
const openaiModelSelect = document.getElementById('openai-model');
const geminiKeyInput = document.getElementById('gemini-key');
const geminiModelSelect = document.getElementById('gemini-model');
const saveSettingsBtn = document.getElementById('save-settings');
const saveStatusEl = document.getElementById('save-status');

const systemPromptTextarea = document.getElementById('system-prompt');
const languagePrefSelect = document.getElementById('language-pref');
const savePromptBtn = document.getElementById('save-prompt');
const savePromptStatusEl = document.getElementById('save-prompt-status');

const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');

let currentProvider = 'openai';

// ---- Tab switching ----
tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    tabBtns.forEach(b => b.classList.remove('active'));
    tabContents.forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${tab}`).classList.add('active');
  });
});

// ---- Provider switching ----
providerBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    currentProvider = btn.dataset.provider;
    providerBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    if (currentProvider === 'openai') {
      settingsOpenAI.classList.remove('hidden');
      settingsGemini.classList.add('hidden');
    } else {
      settingsOpenAI.classList.add('hidden');
      settingsGemini.classList.remove('hidden');
    }

    chrome.storage.local.set({ [STORAGE_KEYS.PROVIDER]: currentProvider });
  });
});

// ---- Show/hide password ----
document.querySelectorAll('.toggle-visibility').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.target);
    if (target.type === 'password') {
      target.type = 'text';
      btn.querySelector('.eye-icon').style.opacity = '0.5';
    } else {
      target.type = 'password';
      btn.querySelector('.eye-icon').style.opacity = '1';
    }
  });
});

// ---- Save settings ----
saveSettingsBtn.addEventListener('click', () => {
  const data = {
    [STORAGE_KEYS.PROVIDER]: currentProvider,
    [STORAGE_KEYS.OPENAI_KEY]: openaiKeyInput.value.trim(),
    [STORAGE_KEYS.OPENAI_MODEL]: openaiModelSelect.value,
    [STORAGE_KEYS.GEMINI_KEY]: geminiKeyInput.value.trim(),
    [STORAGE_KEYS.GEMINI_MODEL]: geminiModelSelect.value,
  };

  chrome.storage.local.set(data, () => {
    showStatus(saveStatusEl, '✓ Settings saved', 'success');
    updateStatusBar();
  });
});

// ---- Save prompt ----
savePromptBtn.addEventListener('click', () => {
  const data = {
    [STORAGE_KEYS.SYSTEM_PROMPT]: systemPromptTextarea.value.trim(),
    [STORAGE_KEYS.LANGUAGE_PREF]: languagePrefSelect.value,
  };

  chrome.storage.local.set(data, () => {
    showStatus(savePromptStatusEl, '✓ Prompt saved', 'success');
  });
});

// ---- Status helpers ----
function showStatus(el, message, type) {
  el.textContent = message;
  el.className = `save-status ${type}`;
  setTimeout(() => {
    el.textContent = '';
    el.className = 'save-status';
  }, 2500);
}

function updateStatusBar() {
  chrome.storage.local.get([
    STORAGE_KEYS.PROVIDER,
    STORAGE_KEYS.OPENAI_KEY,
    STORAGE_KEYS.GEMINI_KEY,
  ], (result) => {
    const provider = result[STORAGE_KEYS.PROVIDER] || 'openai';
    const key = provider === 'openai'
      ? result[STORAGE_KEYS.OPENAI_KEY]
      : result[STORAGE_KEYS.GEMINI_KEY];

    if (key && key.length > 10) {
      statusDot.className = 'status-dot ready';
      statusText.textContent = `Ready · ${provider === 'openai' ? 'OpenAI' : 'Gemini'}`;
    } else {
      statusDot.className = 'status-dot error';
      statusText.textContent = 'API key required';
    }
  });
}

// ---- Load saved values on open ----
function loadSavedValues() {
  chrome.storage.local.get(Object.values(STORAGE_KEYS), (result) => {
    // Provider
    const provider = result[STORAGE_KEYS.PROVIDER] || 'openai';
    currentProvider = provider;
    providerBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.provider === provider);
    });
    if (provider === 'gemini') {
      settingsOpenAI.classList.add('hidden');
      settingsGemini.classList.remove('hidden');
    }

    // Keys & models
    if (result[STORAGE_KEYS.OPENAI_KEY]) {
      openaiKeyInput.value = result[STORAGE_KEYS.OPENAI_KEY];
    }
    if (result[STORAGE_KEYS.OPENAI_MODEL]) {
      openaiModelSelect.value = result[STORAGE_KEYS.OPENAI_MODEL];
    }
    if (result[STORAGE_KEYS.GEMINI_KEY]) {
      geminiKeyInput.value = result[STORAGE_KEYS.GEMINI_KEY];
    }
    if (result[STORAGE_KEYS.GEMINI_MODEL]) {
      geminiModelSelect.value = result[STORAGE_KEYS.GEMINI_MODEL];
    }

    // Prompt
    if (result[STORAGE_KEYS.SYSTEM_PROMPT]) {
      systemPromptTextarea.value = result[STORAGE_KEYS.SYSTEM_PROMPT];
    }
    if (result[STORAGE_KEYS.LANGUAGE_PREF]) {
      languagePrefSelect.value = result[STORAGE_KEYS.LANGUAGE_PREF];
    }

    updateStatusBar();
  });
}

loadSavedValues();
