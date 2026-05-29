chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      ai_provider: 'openai',
      openai_model: 'gpt-4o-mini',
      gemini_model: 'gemini-2.0-flash',
      language_pref: 'auto',
      system_prompt: '',
    });
  }
});
