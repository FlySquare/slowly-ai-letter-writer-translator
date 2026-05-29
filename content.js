(function () {
  'use strict';

  // Avoid double-injection
  if (document.getElementById('sai-ai-letter-btn')) return;

  const STORAGE_KEYS = {
    PROVIDER: 'ai_provider',
    OPENAI_KEY: 'openai_api_key',
    OPENAI_MODEL: 'openai_model',
    GEMINI_KEY: 'gemini_api_key',
    GEMINI_MODEL: 'gemini_model',
    SYSTEM_PROMPT: 'system_prompt',
    LANGUAGE_PREF: 'language_pref',
  };

  // ===== Inject toolbar buttons next to editor toolbar button =====

  function injectToolbarButtons() {
    const refBtn = document.querySelector('.btn.ml-2.editor-btn.btn-outline-dark');
    if (!refBtn) return;

    let aiBtn = document.getElementById('sai-ai-letter-btn');
    if (!aiBtn) {
      aiBtn = document.createElement('button');
      aiBtn.id = 'sai-ai-letter-btn';
      aiBtn.type = 'button';
      aiBtn.className = 'btn ml-2 editor-btn btn-outline-dark sai-ai-letter-btn';
      aiBtn.innerHTML = `
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="margin-right:5px;vertical-align:-1px">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/>
        </svg>
        AI Letter
      `;
      aiBtn.addEventListener('click', () => {
        openLetterModal();
      });
      refBtn.parentNode.insertBefore(aiBtn, refBtn);
    }

    let translateBtn = document.getElementById('sai-translate-btn');
    if (!translateBtn) {
      translateBtn = document.createElement('button');
      translateBtn.id = 'sai-translate-btn';
      translateBtn.type = 'button';
      translateBtn.className = 'btn ml-2 editor-btn btn-outline-dark sai-translate-btn';
      translateBtn.setAttribute('aria-label', 'Translate text');
      translateBtn.setAttribute('title', 'Translate text');
      translateBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 8h14"/>
          <path d="M9 4h1"/>
          <path d="M14 20l4-9 4 9" transform="translate(-2 0)"/>
          <path d="M6 20l6-12 6 12" opacity="0"/>
          <path d="M4 14c3-1 6-4 8-10"/>
          <path d="M9 14c-1.5-1.2-3-3-4-6"/>
          <path d="M14 18h8"/>
        </svg>
      `;
      translateBtn.addEventListener('click', () => {
        openTranslateModal();
      });
      refBtn.parentNode.insertBefore(translateBtn, aiBtn);
    }

    ensureLetterModal();
    ensureTranslateModal();
    bindEditorTracking();
    updateTranslateButtonState();
  }

  function injectReadTranslateButtons() {
    ensureTranslateModal();

    const copyIcons = document.querySelectorAll('.icon-copy.h5.font-weight-normal');
    copyIcons.forEach((copyIcon) => {
      const letterElement = findReadableLetterTextElement(copyIcon);
      if (!letterElement) return;

      const targetContainer = findReadTranslateContainer(copyIcon);
      if (!targetContainer || targetContainer.querySelector('.sai-read-translate-btn')) return;

      const translateBtn = document.createElement('button');
      translateBtn.type = 'button';
      translateBtn.className = 'btn px-2 mx-1 my-0 text-primary sai-read-translate-btn';
      translateBtn.setAttribute('aria-label', 'Translate letter');
      translateBtn.setAttribute('title', 'Translate letter');
      translateBtn.innerHTML = '<span class="icon-translate h5 font-weight-normal"></span>';
      translateBtn.addEventListener('click', () => {
        openTranslateModal({ mode: 'reader', targetElement: letterElement });
      });

      targetContainer.insertBefore(translateBtn, targetContainer.firstChild);
    });
  }

  // Run once immediately in case the editor is already in the DOM
  injectToolbarButtons();
  injectReadTranslateButtons();

  // Watch for dynamic DOM changes (Slowly is a SPA)
  const observer = new MutationObserver(() => {
    injectToolbarButtons();
    injectReadTranslateButtons();
    updateTranslateButtonState();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // ===== Friend data store =====
  // Keyed by post/friendship ID extracted from URL
  // e.g. https://api.getslowly.com/friend/56641175/all → key '56641175'
  const friendDataStore = new Map();
  let latestFriendKey = null;

  window.addEventListener('sai:friend-data', (e) => {
    const { url, data } = e.detail;
    const match = url.match(/\/friend\/(\d+)\/all/);
    if (!match) return;
    const key = match[1];
    // Merge pages: if we already have data for this key, append new comments
    if (friendDataStore.has(key)) {
      const existing = friendDataStore.get(key);
      const existingIds = new Set(existing.comments.map(c => c.id));
      const newComments = (data?.comments?.data ?? []).filter(c => !existingIds.has(c.id));
      existing.comments = existing.comments.concat(newComments);
      existing.raw = data;
    } else {
      friendDataStore.set(key, {
        raw: data,
        comments: data?.comments?.data ?? [],
      });
    }
    latestFriendKey = key;
  });

  // ===== State =====
  let config = {};
  let currentTranslateContext = {
    mode: 'editor',
    targetElement: null,
  };

  // ===== Load config =====
  function loadConfig(callback) {
    chrome.storage.local.get(Object.values(STORAGE_KEYS), (result) => {
      config = result;
      callback(result);
    });
  }

  // ===== Log letters to console (debug helper) =====
  function buildLetterHistory() {
    if (!latestFriendKey) return null;
    const entry = friendDataStore.get(latestFriendKey);
    if (!entry || !entry.comments.length) return null;

    const sorted = [...entry.comments].sort((a, b) =>
      new Date(a.deliver_at || a.created_at) - new Date(b.deliver_at || b.created_at)
    );

    const formatted = sorted
      .map(c => {
        const rawDate = c.deliver_at || c.created_at;
        const dateStr = rawDate
          ? new Date(rawDate + ' UTC').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })
          : '?';
        return `${c.name} (${dateStr}):\n${c.body}`;
      })
      .join('\n\n' + '─'.repeat(60) + '\n\n');

    console.group(`[SAI] Letter history — friend post ${latestFriendKey} (${sorted.length} letters)`);
    console.log(formatted);
    console.groupEnd();

    return formatted;
  }

  // ===== Generate letter with history and insert into textarea =====
  async function generateAndInsert(userGuidance, actionBtn) {
    const history = buildLetterHistory();

    const cfg = await getStoredConfig();
    const provider = cfg[STORAGE_KEYS.PROVIDER] || 'openai';
    const apiKey = provider === 'openai'
      ? cfg[STORAGE_KEYS.OPENAI_KEY]
      : cfg[STORAGE_KEYS.GEMINI_KEY];

    if (!apiKey || apiKey.length < 10) {
      throw new Error('API key not found. Set your API key from the extension popup.');
    }

    actionBtn.disabled = true;
    actionBtn.textContent = 'Writing...';

    try {
      let result;
      if (provider === 'openai') {
        result = await callOpenAI(cfg, history, userGuidance);
      } else {
        result = await callGemini(cfg, history, userGuidance);
      }

      const editor = findSlowlyEditor();
      if (editor) {
        insertIntoEditor(editor, result);
        closeLetterModal();
      } else {
        await navigator.clipboard.writeText(result).catch(() => {});
        throw new Error('Textarea not found; the generated text was copied to the clipboard.');
      }
    } finally {
      actionBtn.disabled = false;
      actionBtn.textContent = 'Generate Letter';
    }
  }

  async function translateCurrentText(targetLanguage) {
    const sourceText = getCurrentTranslateSourceText();

    if (!sourceText) {
      throw new Error('No text found to translate.');
    }

    const cfg = await getStoredConfig();
    const provider = cfg[STORAGE_KEYS.PROVIDER] || 'openai';
    const apiKey = provider === 'openai'
      ? cfg[STORAGE_KEYS.OPENAI_KEY]
      : cfg[STORAGE_KEYS.GEMINI_KEY];

    if (!apiKey || apiKey.length < 10) {
      throw new Error('API key not found. Set your API key from the extension popup.');
    }

    if (provider === 'openai') {
      return await callOpenAITranslate(cfg, sourceText, targetLanguage);
    }
    return await callGeminiTranslate(cfg, sourceText, targetLanguage);
  }

  // ===== Render panel content =====
  function renderPanelBody(cfg) {
    const body = document.getElementById('sai-panel-body');
    const provider = cfg[STORAGE_KEYS.PROVIDER] || 'openai';
    const apiKey = provider === 'openai'
      ? cfg[STORAGE_KEYS.OPENAI_KEY]
      : cfg[STORAGE_KEYS.GEMINI_KEY];
    const model = provider === 'openai'
      ? (cfg[STORAGE_KEYS.OPENAI_MODEL] || 'gpt-4o-mini')
      : (cfg[STORAGE_KEYS.GEMINI_MODEL] || 'gemini-2.0-flash');
    const providerLabel = provider === 'openai' ? 'OpenAI · ' + model : 'Gemini · ' + model;

    if (!apiKey || apiKey.length < 10) {
      body.innerHTML = `
        <div class="sai-not-configured">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#8a9bb5" stroke-width="1.5" style="margin-bottom:12px">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <p>No API key configured.<br/>Open the <strong>extension popup</strong> to add your OpenAI or Gemini API key.</p>
        </div>
      `;
      return;
    }

    body.innerHTML = `
      <div class="sai-provider-badge">
        <span class="dot"></span>
        ${escapeHtml(providerLabel)}
      </div>

      <div class="sai-section-label">What to write about</div>
      <textarea
        id="sai-user-input"
        class="sai-textarea"
        placeholder="Describe what you want in your letter. E.g. 'Tell my pen pal about my weekend hiking trip and ask about their hobbies.'"
        rows="4"
      ></textarea>

      <button class="sai-generate-btn" id="sai-generate-btn">
        <span class="sai-btn-text">✨ Generate Letter</span>
        <div class="sai-spinner"></div>
      </button>

      <div class="sai-error-msg" id="sai-error-msg"></div>

      <div class="sai-result-section" id="sai-result-section">
        <div class="sai-result-header">
          <div class="sai-section-label" style="margin-bottom:0">Generated Letter</div>
          <div class="sai-result-actions">
            <button class="sai-action-btn" id="sai-regenerate-btn">↻ Redo</button>
            <button class="sai-action-btn primary" id="sai-insert-btn">Insert ↵</button>
          </div>
        </div>
        <textarea id="sai-result-text" class="sai-result-text" rows="8" spellcheck="true"></textarea>
      </div>
    `;

    // Bind generate button
    const generateBtn = document.getElementById('sai-generate-btn');
    const regenerateBtn = document.getElementById('sai-regenerate-btn');
    const insertBtn = document.getElementById('sai-insert-btn');

    generateBtn.addEventListener('click', () => handleGenerate(cfg));
    regenerateBtn.addEventListener('click', () => handleGenerate(cfg));
    insertBtn.addEventListener('click', handleInsert);
  }

  // ===== Generate letter =====
  async function handleGenerate(cfg) {
    const userInput = document.getElementById('sai-user-input')?.value?.trim();
    if (!userInput) {
      showError('Please describe what you want to write about.');
      return;
    }

    const generateBtn = document.getElementById('sai-generate-btn');
    const errorEl = document.getElementById('sai-error-msg');
    const resultSection = document.getElementById('sai-result-section');
    const resultText = document.getElementById('sai-result-text');

    generateBtn.classList.add('loading');
    generateBtn.disabled = true;
    errorEl.classList.remove('visible');
    resultSection.classList.remove('visible');

    try {
      const provider = cfg[STORAGE_KEYS.PROVIDER] || 'openai';
      let result;

      if (provider === 'openai') {
        result = await callOpenAI(cfg, userInput);
      } else {
        result = await callGemini(cfg, userInput);
      }

      resultText.value = result;
      resultSection.classList.add('visible');
      resultText.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      showError(err.message || 'Failed to generate letter. Please check your API key and try again.');
    } finally {
      generateBtn.classList.remove('loading');
      generateBtn.disabled = false;
    }
  }

  // ===== OpenAI API call =====
  async function callOpenAI(cfg, historyContext, userGuidance) {
    const apiKey = cfg[STORAGE_KEYS.OPENAI_KEY];
    const model = cfg[STORAGE_KEYS.OPENAI_MODEL] || 'gpt-4o-mini';
    const systemPrompt = buildSystemPrompt(cfg, historyContext);

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: buildLetterRequest(userGuidance) },
        ],
        temperature: 0.8,
        max_tokens: 8000,
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const msg = errData?.error?.message || `OpenAI error: ${response.status}`;
      throw new Error(msg);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  }

  // ===== Gemini API call =====
  async function callGemini(cfg, historyContext, userGuidance) {
    const apiKey = cfg[STORAGE_KEYS.GEMINI_KEY];
    const model = cfg[STORAGE_KEYS.GEMINI_MODEL] || 'gemini-2.0-flash';
    const systemPrompt = buildSystemPrompt(cfg, historyContext);
    const fullPrompt = `${systemPrompt}\n\n${buildLetterRequest(userGuidance)}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: fullPrompt }] }],
        generationConfig: buildGeminiGenerationConfig(model, 'letter'),
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const msg = errData?.error?.message || `Gemini error: ${response.status}`;
      throw new Error(msg);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  }

  async function callOpenAITranslate(cfg, sourceText, targetLanguage) {
    const apiKey = cfg[STORAGE_KEYS.OPENAI_KEY];
    const model = cfg[STORAGE_KEYS.OPENAI_MODEL] || 'gpt-4o-mini';
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'You are a translation assistant. Translate the provided text accurately into the requested target language. Preserve meaning, tone, paragraph breaks, and emojis. Output only the translated text.'
          },
          {
            role: 'user',
            content: `Target language: ${targetLanguage}\n\nText to translate:\n${sourceText}`
          }
        ],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const msg = errData?.error?.message || `OpenAI error: ${response.status}`;
      throw new Error(msg);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  }

  async function callGeminiTranslate(cfg, sourceText, targetLanguage) {
    const apiKey = cfg[STORAGE_KEYS.GEMINI_KEY];
    const model = cfg[STORAGE_KEYS.GEMINI_MODEL] || 'gemini-2.0-flash';
    const prompt = `You are a translation assistant. Translate the text below into ${targetLanguage}. Preserve meaning, tone, paragraph breaks, and emojis. Output only the translated text.\n\nText to translate:\n${sourceText}`;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: buildGeminiGenerationConfig(model, 'translation'),
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const msg = errData?.error?.message || `Gemini error: ${response.status}`;
      throw new Error(msg);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  }

  // ===== Build system prompt =====
  function buildSystemPrompt(cfg, historyContext) {
    const userPrompt = cfg[STORAGE_KEYS.SYSTEM_PROMPT];
    const lang = cfg[STORAGE_KEYS.LANGUAGE_PREF] || 'auto';

    let base = 'You are a helpful assistant that writes heartfelt, personal letters for a pen pal application called Slowly. Write in a warm, genuine, and engaging tone.';

    if (userPrompt && userPrompt.trim()) {
      base = userPrompt.trim();
    }

    if (lang && lang !== 'auto') {
      const langMap = { en: 'English', tr: 'Turkish', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', ko: 'Korean', zh: 'Chinese' };
      const langName = langMap[lang] || lang;
      base += `\n\nIMPORTANT: Write the letter in ${langName}.`;
    }

    base += '\n\nOutput ONLY the letter text, without any meta-commentary or titles.';

    if (historyContext) {
      base += `\n\n---\nBelow is the full letter conversation history between the user and their pen pal (oldest first). Use this as context to write the next reply:\n\n${historyContext}`;
    }

    return base;
  }

  function buildLetterRequest(userGuidance) {
    const guidance = (userGuidance || '').trim();
    if (!guidance) {
      return 'Write the next reply letter based on the conversation history above.';
    }
    return `Write the next reply letter based on the conversation history above. Follow these extra instructions from the user carefully: ${guidance}`;
  }

  function buildGeminiGenerationConfig(model, mode) {
    const isGemini3 = model.startsWith('gemini-3');
    const isTranslation = mode === 'translation';
    const config = {
      temperature: isTranslation ? 0.2 : 0.8,
      maxOutputTokens: 8000,
    };

    if (isGemini3) {
      // Gemini 3 models spend part of the output budget on hidden thinking.
      // Lower thinking preserves more visible tokens for the final answer.
      config.thinkingConfig = {
        thinkingLevel: 'LOW',
      };
    }

    return config;
  }

  // ===== Insert letter into Slowly editor =====
  function handleInsert() {
    const resultText = document.getElementById('sai-result-text');
    const letterContent = resultText?.value?.trim();
    if (!letterContent) return;

    // Try to find Slowly's text editor (contenteditable or textarea)
    const editor = findSlowlyEditor();

    if (editor) {
      insertIntoEditor(editor, letterContent);
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(letterContent).then(() => {
        showError('Editor not found — letter copied to clipboard! Paste it manually.');
      }).catch(() => {
        showError('Editor not found and clipboard unavailable. Please copy the text manually.');
      });
    }
  }

  function findSlowlyEditor() {
    const selectors = [
      'textarea.form-control',          // Slowly's known class
      '[contenteditable="true"]',
      'textarea[placeholder*="letter"]',
      'textarea[placeholder*="write"]',
      'textarea[placeholder*="mektup"]',
      '.ql-editor',
      '.ProseMirror',
      'textarea.letter-input',
      'div[data-contents="true"]',
      '[class*="compose"] textarea',
      '[class*="write"] textarea',
      '[class*="editor"] [contenteditable="true"]',
    ];

    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && isVisible(el)) return el;
    }
    return null;
  }

  function findReadableLetterTextElement(anchor) {
    if (!anchor) return null;

    const nearbyContainer = anchor.closest('.d-flex, .media, .card, .message, .comment, .modal-content, .position-relative');
    if (nearbyContainer) {
      const nearbyPreWrap = nearbyContainer.querySelector('.pre-wrap');
      if (nearbyPreWrap && isVisible(nearbyPreWrap)) return nearbyPreWrap;
    }

    const allPreWraps = Array.from(document.querySelectorAll('.pre-wrap')).filter(isVisible);
    if (allPreWraps.length === 1) return allPreWraps[0];

    const anchorRect = anchor.getBoundingClientRect();
    let bestElement = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    allPreWraps.forEach((element) => {
      const rect = element.getBoundingClientRect();
      const distance = Math.abs(rect.top - anchorRect.top) + Math.abs(rect.left - anchorRect.left);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestElement = element;
      }
    });

    return bestElement;
  }

  function findReadTranslateContainer(anchor) {
    if (!anchor) return null;

    const nearbyContainer = anchor.closest('.row, .d-flex, .media, .card, .message, .comment, .modal-content, .position-relative');
    if (nearbyContainer) {
      const localTarget = nearbyContainer.querySelector('.col-pixel-width-200');
      if (localTarget && isVisible(localTarget)) return localTarget;
    }

    const allTargets = Array.from(document.querySelectorAll('.col-pixel-width-200')).filter(isVisible);
    if (allTargets.length === 1) return allTargets[0];

    const anchorRect = anchor.getBoundingClientRect();
    let bestElement = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    allTargets.forEach((element) => {
      const rect = element.getBoundingClientRect();
      const distance = Math.abs(rect.top - anchorRect.top) + Math.abs(rect.left - anchorRect.left);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestElement = element;
      }
    });

    return bestElement;
  }

  function getCurrentTranslateSourceText() {
    if (currentTranslateContext.mode === 'reader' && currentTranslateContext.targetElement) {
      return (currentTranslateContext.targetElement.innerText || currentTranslateContext.targetElement.textContent || '').trim();
    }

    const editor = findSlowlyEditor();
    return getEditorText(editor).trim();
  }

  function getEditorText(editor) {
    if (!editor) return '';
    if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
      return editor.value || '';
    }
    if (editor.isContentEditable) {
      return editor.innerText || editor.textContent || '';
    }
    return '';
  }

  function bindEditorTracking() {
    const editor = findSlowlyEditor();
    if (!editor || editor.dataset.saiTracked === '1') return;

    editor.dataset.saiTracked = '1';
    editor.addEventListener('input', updateTranslateButtonState);
    editor.addEventListener('keyup', updateTranslateButtonState);
    editor.addEventListener('change', updateTranslateButtonState);
  }

  function updateTranslateButtonState() {
    const translateBtn = document.getElementById('sai-translate-btn');
    if (!translateBtn) return;

    const editor = findSlowlyEditor();
    const hasText = !!getEditorText(editor).trim();
    translateBtn.disabled = !hasText;
    translateBtn.classList.toggle('sai-disabled', !hasText);
  }

  function ensureLetterModal() {
    if (document.getElementById('sai-letter-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'sai-letter-modal';
    modal.className = 'sai-modal';
    modal.innerHTML = `
      <div class="sai-modal-backdrop" data-sai-letter-close="1"></div>
      <div class="sai-modal-card" role="dialog" aria-modal="true" aria-labelledby="sai-letter-title">
        <div class="sai-modal-header">
          <div>
            <div class="sai-modal-title" id="sai-letter-title">AI Letter</div>
            <div class="sai-modal-subtitle">Add extra guidance for the letter. Example: ask 2 questions and apologize for replying late.</div>
          </div>
          <button type="button" class="sai-modal-close" id="sai-letter-close" aria-label="Close">✕</button>
        </div>
        <div class="sai-modal-body">
          <label class="sai-modal-label" for="sai-letter-guidance">Direction</label>
          <textarea id="sai-letter-guidance" class="sai-modal-input" rows="5" placeholder="Example: Use a warmer tone, ask 3 questions, and apologize for replying late because I have been busy."></textarea>
          <div class="sai-modal-actions">
            <button type="button" class="sai-modal-btn sai-modal-btn-primary" id="sai-letter-run">Generate Letter</button>
          </div>
          <div class="sai-modal-error" id="sai-letter-error"></div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', (event) => {
      if (event.target.dataset.saiLetterClose === '1' || event.target.id === 'sai-letter-close') {
        closeLetterModal();
      }
    });

    document.getElementById('sai-letter-run').addEventListener('click', async () => {
      const errorEl = document.getElementById('sai-letter-error');
      const actionBtn = document.getElementById('sai-letter-run');
      const guidance = document.getElementById('sai-letter-guidance').value.trim();
      errorEl.textContent = '';

      try {
        await generateAndInsert(guidance, actionBtn);
      } catch (err) {
        errorEl.textContent = err.message || 'Failed to generate the letter.';
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal.classList.contains('visible')) {
        closeLetterModal();
      }
    });
  }

  function ensureTranslateModal() {
    if (document.getElementById('sai-translate-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'sai-translate-modal';
    modal.className = 'sai-modal';
    modal.innerHTML = `
      <div class="sai-modal-backdrop" data-sai-close="1"></div>
      <div class="sai-modal-card" role="dialog" aria-modal="true" aria-labelledby="sai-translate-title">
        <div class="sai-modal-header">
          <div>
            <div class="sai-modal-title" id="sai-translate-title">Translate</div>
            <div class="sai-modal-subtitle">The text currently inside the textarea will be translated by AI.</div>
          </div>
          <button type="button" class="sai-modal-close" id="sai-translate-close" aria-label="Close">✕</button>
        </div>
        <div class="sai-modal-body">
          <div class="sai-modal-stage sai-modal-stage-controls" id="sai-translate-controls">
            <label class="sai-modal-label" for="sai-translate-language">Target language</label>
            <select id="sai-translate-language" class="sai-modal-select">
              <option value="English">English</option>
              <option value="Turkish">Turkish</option>
              <option value="Spanish">Spanish</option>
              <option value="German">German</option>
              <option value="French">French</option>
              <option value="Japanese">Japanese</option>
              <option value="Korean">Korean</option>
              <option value="Arabic">Arabic</option>
              <option value="Russian">Russian</option>
              <option value="Portuguese">Portuguese</option>
            </select>
            <div class="sai-modal-actions">
              <button type="button" class="sai-modal-btn sai-modal-btn-primary" id="sai-translate-run">Translate</button>
            </div>
          </div>
          <div class="sai-modal-stage sai-modal-stage-loading" id="sai-translate-loading">
            <div class="sai-modal-loader"></div>
            <p class="sai-modal-loading-text">Preparing translation...</p>
          </div>
          <div class="sai-modal-error" id="sai-translate-error"></div>
          <div class="sai-modal-stage sai-modal-stage-result" id="sai-translate-result-wrap">
            <textarea id="sai-translate-result" class="sai-modal-result-textarea" rows="12" readonly></textarea>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', (event) => {
      if (event.target.dataset.saiClose === '1' || event.target.id === 'sai-translate-close') {
        closeTranslateModal();
      }
    });

    document.getElementById('sai-translate-run').addEventListener('click', async () => {
      const targetLanguage = document.getElementById('sai-translate-language').value;
      const errorEl = document.getElementById('sai-translate-error');
      const resultEl = document.getElementById('sai-translate-result');
      errorEl.textContent = '';
      setTranslateModalState('loading');

      try {
        const translated = await translateCurrentText(targetLanguage);
        if (currentTranslateContext.mode === 'reader' && currentTranslateContext.targetElement) {
          currentTranslateContext.targetElement.textContent = translated;
          closeTranslateModal();
        } else {
          resultEl.value = translated;
          setTranslateModalState('result');
        }
      } catch (err) {
        errorEl.textContent = err.message || 'Translation failed.';
        setTranslateModalState('controls');
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal.classList.contains('visible')) {
        closeTranslateModal();
      }
    });
  }

  function openTranslateModal(options = {}) {
    ensureTranslateModal();

    const mode = options.mode || 'editor';
    const targetElement = options.targetElement || null;

    if (mode === 'editor') {
      updateTranslateButtonState();
      const translateBtn = document.getElementById('sai-translate-btn');
      if (!translateBtn || translateBtn.disabled) return;
    }

    if (mode === 'reader' && (!targetElement || !(targetElement.innerText || targetElement.textContent || '').trim())) {
      return;
    }

    currentTranslateContext = { mode, targetElement };

    const modal = document.getElementById('sai-translate-modal');
    const errorEl = document.getElementById('sai-translate-error');
    const resultEl = document.getElementById('sai-translate-result');
    const subtitleEl = document.querySelector('#sai-translate-modal .sai-modal-subtitle');
    errorEl.textContent = '';
    resultEl.value = '';
    setTranslateModalState('controls');
    if (subtitleEl) {
      subtitleEl.textContent = mode === 'reader'
        ? 'The currently opened letter will be translated and replaced in place.'
        : 'The text currently inside the textarea will be translated by AI.';
    }
    modal.classList.add('visible');
  }

  function closeTranslateModal() {
    const modal = document.getElementById('sai-translate-modal');
    if (modal) {
      modal.classList.remove('visible');
    }
  }

  function openLetterModal() {
    const modal = document.getElementById('sai-letter-modal');
    const errorEl = document.getElementById('sai-letter-error');
    const inputEl = document.getElementById('sai-letter-guidance');
    errorEl.textContent = '';
    inputEl.value = '';
    modal.classList.add('visible');
    inputEl.focus();
  }

  function closeLetterModal() {
    const modal = document.getElementById('sai-letter-modal');
    if (modal) {
      modal.classList.remove('visible');
    }
  }

  function setTranslateModalState(state) {
    const controls = document.getElementById('sai-translate-controls');
    const loading = document.getElementById('sai-translate-loading');
    const result = document.getElementById('sai-translate-result-wrap');
    if (!controls || !loading || !result) return;

    controls.classList.toggle('visible', state === 'controls');
    loading.classList.toggle('visible', state === 'loading');
    result.classList.toggle('visible', state === 'result');
  }

  function insertIntoEditor(editor, text) {
    editor.focus();

    if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
      // React tracks value via _valueTracker. Clear it first so React
      // sees this as a real change and fires its synthetic onChange.
      const proto = editor.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (nativeSetter) {
        nativeSetter.call(editor, text);
      } else {
        editor.value = text;
      }
      const tracker = editor._valueTracker;
      if (tracker) tracker.setValue('');
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      editor.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (editor.isContentEditable) {
      document.execCommand('selectAll');
      document.execCommand('insertText', false, text);
      editor.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
    }
  }

  function isVisible(el) {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && !el.closest('[aria-hidden="true"]');
  }

  function getStoredConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.get(Object.values(STORAGE_KEYS), (result) => {
        config = result;
        resolve(result);
      });
    });
  }

  // ===== Helpers =====
  function showError(msg) {
    const el = document.getElementById('sai-error-msg');
    if (el) {
      el.textContent = msg;
      el.classList.add('visible');
    }
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

})();
