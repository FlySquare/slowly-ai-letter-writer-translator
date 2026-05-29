# Slowly AI Letter Writer & Translator

[![Release](https://img.shields.io/github/v/release/FlySquare/slowly-ai-letter-writer-translator?display_name=tag)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/releases)
[![Tag](https://badgen.net/github/tag/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/tags)
[![License](https://img.shields.io/github/license/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/blob/main/LICENSE)
[![Stars](https://badgen.net/github/stars/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/stargazers)
[![Forks](https://badgen.net/github/forks/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/network/members)
[![Issues](https://img.shields.io/github/issues/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/issues)
[![Last Commit](https://img.shields.io/github/last-commit/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator/commits/main)
[![Repo Size](https://img.shields.io/github/repo-size/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator)
[![Top Language](https://img.shields.io/github/languages/top/FlySquare/slowly-ai-letter-writer-translator)](https://github.com/FlySquare/slowly-ai-letter-writer-translator)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-MV3-4285F4)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)

AI-powered Chrome extension for [Slowly Web](https://web.slowly.app/) that helps you write better letters, translate drafts, and translate received letters directly inside the Slowly interface.

The extension works only on `https://web.slowly.app/*` and supports both OpenAI and Gemini APIs with your own API key.

## Features

- Generate reply letters from the Slowly compose screen using AI.
- Build context from previously loaded Slowly friend-letter history.
- Translate the current compose text into another language.
- Translate opened letters directly in read mode and replace the visible letter text in place.
- Switch between OpenAI and Gemini from the popup settings.
- Choose your preferred model for each provider.
- Save a custom writing prompt to control tone, personality, and style.
- Store settings locally in the browser using Chrome extension storage.

## Screenshots

### 1. Settings Screen

Configure the AI provider, enter your API key, and choose the model you want to use.

<p align="center">
	<img src="https://raw.githubusercontent.com/FlySquare/slowly-ai-letter-writer-translator/refs/heads/main/screenshots/1.png" alt="Settings screen" width="400" />
</p>

### 2. Letter Prompt Screen

Define your writing style, tone, and preferred output language from the prompt settings tab.

<p align="center">
	<img src="https://raw.githubusercontent.com/FlySquare/slowly-ai-letter-writer-translator/refs/heads/main/screenshots/2.png" alt="Letter prompt screen" width="400" />
</p>

### 3. Compose Toolbar Integration

The extension injects both the `AI Letter` button and the compose translation button directly into the Slowly writing interface.

<p align="center">
	<img src="https://raw.githubusercontent.com/FlySquare/slowly-ai-letter-writer-translator/refs/heads/main/screenshots/3.png" alt="Compose toolbar integration" width="560" />
</p>

### 4. Translation Modal

Choose a target language and translate the current draft using the built-in translation modal.

<p align="center">
	<img src="https://raw.githubusercontent.com/FlySquare/slowly-ai-letter-writer-translator/refs/heads/main/screenshots/4.png" alt="Translation modal" width="560" />
</p>

### 5. Read-Mode Translation

Translate received letters into any supported language directly from the reading screen using the added translate button.

<p align="center">
	<img src="https://raw.githubusercontent.com/FlySquare/slowly-ai-letter-writer-translator/refs/heads/main/screenshots/5.png" alt="Read-mode translation button" width="560" />
</p>

### 6. AI Letter Direction Modal

When you click `AI Letter`, the extension opens a modal where you can add extra direction before generating the reply.

<p align="center">
	<img src="https://raw.githubusercontent.com/FlySquare/slowly-ai-letter-writer-translator/refs/heads/main/screenshots/6.png" alt="AI letter direction modal" width="560" />
</p>

## How It Works

This project is a Manifest V3 Chrome extension.

Main parts of the project:

- `manifest.json`: extension metadata, permissions, host permissions, popup, background worker, and content script registration.
- `popup.html`, `popup.css`, `popup.js`: settings UI for provider selection, API keys, model selection, prompt, and language preference.
- `background.js`: sets default extension values on install.
- `interceptor.js`: runs in the page `MAIN` world and intercepts Slowly API responses so friend-letter history can be captured.
- `content.js`: injects UI into Slowly, opens AI modals, generates letters, translates text, and manages read-mode translation.
- `content.css`: styles injected buttons, panels, and modals inside Slowly Web.

## Key Capabilities

### 1. AI Letter Generation

When you open the Slowly compose area, the extension injects an `AI Letter` button into the editor toolbar. You can provide extra direction such as tone, questions to ask, or details to mention, and the extension generates a draft directly into the editor.

### 2. History-Aware Replies

The extension intercepts Slowly friend-letter API traffic and uses that data to assemble context from loaded conversations. This gives the model better awareness of the ongoing exchange when generating replies.

### 3. Compose Translation

The translate button in the compose toolbar takes the text currently in the editor, sends it to the selected AI provider, and returns a translated version in a modal.

### 4. Read-Mode Letter Translation

On opened letters, the extension injects a translate icon into the reading UI. When pressed, it opens a language picker, translates the visible letter body from the `.pre-wrap` content, and replaces the on-screen text with the translated version.

### 5. Provider and Model Control

The popup lets you choose:

- OpenAI models such as `gpt-4o`, `gpt-4o-mini`, `gpt-4-turbo`, and `gpt-3.5-turbo`
- Gemini models such as `gemini-3.1-pro-preview`, `gemini-3.5-flash`, `gemini-3-flash-preview`, `gemini-3.1-flash-lite`, `gemini-2.5-pro`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.0-flash`, `gemini-2.0-flash-lite`, `gemini-1.5-pro`, and `gemini-1.5-flash`

## Permissions

The extension uses these permissions:

- `storage`: save API keys, provider selection, models, and writing preferences.
- `activeTab`: interact with the current Slowly tab.
- `https://web.slowly.app/*`: inject UI and read Slowly page state.
- `https://api.openai.com/*`: call OpenAI APIs.
- `https://generativelanguage.googleapis.com/*`: call Gemini APIs.

## Installation in Chrome

There is no build step required. This extension can be loaded directly as an unpacked extension.

### 1. Download or Clone the Project

Clone the repository:

```bash
git clone https://github.com/FlySquare/slowly-ai-letter-writer-translator.git
```

Or download the project as a ZIP from GitHub and extract it.

### 2. Open Chrome Extensions Page

Open Google Chrome and go to:

```text
chrome://extensions/
```

### 3. Enable Developer Mode

In the top-right corner of the Chrome Extensions page, enable `Developer mode`.

### 4. Load the Extension

Click `Load unpacked` and select the project folder:

```text
slowly-ai-letter-writer
```

If you renamed the folder locally, just select whatever folder contains `manifest.json`.

### 5. Pin the Extension

After loading, click the Chrome extensions icon and pin `Slowly AI Letter Writer & Translator` so the popup is easy to access.

### 6. Configure the Extension

Click the extension icon to open the popup.

In `Settings`:

- choose `OpenAI` or `Gemini`
- enter your API key
- choose the model you want to use
- click `Save Settings`

In `Letter Prompt`:

- define your preferred writing style
- choose your language preference if needed
- click `Save Prompt`

### 7. Open Slowly Web

Go to:

```text
https://web.slowly.app/
```

Log in to your Slowly account.

### 8. Use the Features

Compose screen:

- use `AI Letter` to generate a reply draft
- use the translate button to translate the current draft

Read screen:

- open a received letter
- click the translate icon in the reading controls
- choose the target language
- translate the visible letter body in place

## Development Notes

- This is a plain JavaScript Chrome extension with no bundler.
- Changes to extension files usually require pressing `Reload` on `chrome://extensions/`.
- Because Slowly is a SPA, UI injection relies on `MutationObserver`.
- Network interception is done through a `MAIN` world script because content scripts cannot directly patch page `fetch` and `XMLHttpRequest` in the same way.

## Privacy and Security

- Your API keys are stored locally using Chrome extension storage.
- Requests are sent directly from the extension to the selected AI provider.
- The extension is scoped to Slowly Web and does not run on other websites.

You should still review the code before using it with personal API keys.

## Project Structure

```text
.
├── background.js
├── content.css
├── content.js
├── icons/
├── interceptor.js
├── manifest.json
├── popup.css
├── popup.html
├── popup.js
└── screenshots/
```

## Roadmap Ideas

- release packaging for easier installation
- optional one-click restore of original letter text after read-mode translation
- more language presets and translation shortcuts
- optional export or backup of saved prompt settings

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
