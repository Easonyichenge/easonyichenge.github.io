(function() {
    'use strict';

    const HTML_ESCAPE_MAP = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };

    const TEXT_EDITABLE_SELECTOR = 'textarea, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="range"]):not([type="color"])';

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch]);
    }

    function serializeForInlineScript(value) {
        return JSON.stringify(value).replace(/</g, '\\u003c');
    }

    function parseSafeHttpUrl(rawUrl) {
        if (!rawUrl) return null;
        try {
            const parsed = new URL(rawUrl.trim());
            return (parsed.protocol === 'http:' || parsed.protocol === 'https:') ? parsed : null;
        } catch {
            return null;
        }
    }

    /**
     * ----------------------------------------------------------------
     * MainApp: 主應用程式模組，負責全域事件處理和工具切換
     * ----------------------------------------------------------------
     */
    const MainApp = {
        state: { activeTool: null },
        dom: {},
        notificationTimer: null,
        init() {
            this.dom = {
                mainContainer: document.getElementById('mainContainer'),
                toolNavRow: document.getElementById('toolNavRow'),
                toolHome: document.getElementById('toolHome'),
                toolHomeBtn: document.getElementById('toolHomeBtn'),
                homeCards: document.querySelectorAll('.tool-home-card'),
                tabs: document.querySelectorAll('.tool-tab'),
                panels: document.querySelectorAll('.tool-panel'),
                notification: document.getElementById('notification'),
            };
            this.bindGlobalEvents();
            TextTool.init(this.showNotification.bind(this));
            ImageTool.init(this.showNotification.bind(this));
            VideoTool.init(this.showNotification.bind(this));
            QrTool.init(this.showNotification.bind(this));
            if (typeof window.ShotTool !== 'undefined') {
                window.ShotTool.init(this.showNotification.bind(this));
            }
        },
        bindGlobalEvents() {
            this.dom.homeCards.forEach(card => card.addEventListener('click', () => this.switchTool(card.dataset.tool)));
            this.dom.toolHomeBtn.addEventListener('click', () => this.switchTool(null));
            this.dom.tabs.forEach(tab => tab.addEventListener('click', () => this.switchTool(tab.dataset.tool)));
            document.addEventListener('paste', this.handleGlobalPaste.bind(this));
            document.addEventListener('dragover', e => e.preventDefault());
            document.addEventListener('drop', e => e.preventDefault());
        },
        switchTool(toolId) {
            if (this.state.activeTool === toolId) return;
            this.state.activeTool = toolId;
            const isHome = !toolId;
            this.dom.mainContainer.classList.toggle('is-home', isHome);
            this.dom.mainContainer.classList.toggle('is-shot', toolId === 'shotTool');
            this.dom.toolHome.classList.toggle('active', isHome);
            this.dom.toolNavRow.classList.toggle('hidden', isHome);
            this.dom.panels.forEach(panel => panel.classList.toggle('active', panel.id === toolId));
            this.dom.tabs.forEach(tab => {
                const isActive = tab.dataset.tool === toolId;
                tab.classList.toggle('active', isActive);
                tab.setAttribute('aria-selected', String(isActive));
            });
        },
        handleGlobalPaste(event) {
            const items = event.clipboardData?.items || [];
            const text = event.clipboardData?.getData('text/plain') || '';
            const isImagePasted = Array.from(items).some(item => item.kind === 'file' && item.type.startsWith('image/'));
            const isVideoPasted = Array.from(items).some(item => item.kind === 'file' && item.type.startsWith('video/'));

            if (isVideoPasted && this.state.activeTool === 'shotTool' && typeof window.ShotTool !== 'undefined') {
                window.ShotTool.handlePagePaste(event);
                return;
            }
            if (isImagePasted) {
                if (this.state.activeTool === 'shotTool' && typeof window.ShotTool !== 'undefined') {
                    window.ShotTool.handlePagePaste(event);
                } else {
                    this.switchTool('imageTool');
                    ImageTool.handlePagePaste(event);
                }
                return;
            }

            const target = event.target;
            if (target instanceof Element && target.closest(TEXT_EDITABLE_SELECTOR)) {
                return;
            }

            if (this.state.activeTool === 'qrTool') {
                if (text) QrTool.handlePagePaste(event);
                return;
            }

            if (parseSafeHttpUrl(text)) {
                this.switchTool('videoTool');
                VideoTool.handlePagePaste(event);
            } else if (text) {
                this.switchTool('textTool');
                TextTool.handlePagePaste(event);
            }
        },
        showNotification(message, duration = 3000) {
            clearTimeout(this.notificationTimer);
            this.dom.notification.textContent = message;
            this.dom.notification.classList.add('show');
            this.notificationTimer = setTimeout(() => {
                this.dom.notification.classList.remove('show');
                this.notificationTimer = null;
            }, duration);
        }
    };

    /**
     * ----------------------------------------------------------------
     * TextTool: 文字排列工具模組
     * ----------------------------------------------------------------
     */
    const TextTool = {
        CONFIG: {
            DEBOUNCE_DELAY: 250,
            MIN_WRAP_WIDTH: 10,
            MAX_WRAP_WIDTH: 200,
            DEFAULT_WRAP_WIDTH: 50,
            REGEX: {
                FOOTNOTE: /\[\d+\]|\(\d+\)|【\d+】|[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g,
                TRAILING_DIGIT_FOOTNOTE: /([a-zA-Z\u4e00-\u9fa5])\d+/g,
                WHITESPACE: /\s+/g,
                SENTENCE_END: /([。！？!?])\s*/g,
                PARAGRAPH_BREAK: /\n\s*\n/,
                LINE_BREAK: /\s*\n\s*/g,
            }
        },
        state: { rawText: '', wrapMode: 'sentence', wrapWidth: 50, stripTrailingDigits: false },
        dom: {},
        debounceTimer: null,
        showNotification: null,
        init(showNotificationCallback) {
            this.showNotification = showNotificationCallback;
            this.cacheDOM();
            this.bindEvents();
            this.updateState({ wrapMode: 'sentence', wrapWidth: this.CONFIG.DEFAULT_WRAP_WIDTH, stripTrailingDigits: false });
        },
        cacheDOM() {
            this.dom = {
                inputText: document.getElementById('inputText'),
                outputText: document.getElementById('outputText'),
                copyButton: document.getElementById('copyButton'),
                optionsContainer: document.getElementById('optionsContainer'),
                charCountContainer: document.getElementById('charCountContainer'),
                wrapCharsInput: document.getElementById('wrapChars'),
                stripTrailingDigitsCheckbox: document.getElementById('stripTrailingDigits'),
            };
        },
        bindEvents() {
            this.dom.inputText.addEventListener('input', e => this.debounce(() => this.updateState({ rawText: e.target.value })));
            this.dom.optionsContainer.addEventListener('input', this.handleOptionsChange.bind(this));
            this.dom.wrapCharsInput.addEventListener('change', e => {
                const clamped = this.clampWrapWidth(e.target.value);
                e.target.value = String(clamped);
                this.updateState({ wrapWidth: clamped });
            });
            this.dom.copyButton.addEventListener('click', this.copyToClipboard.bind(this));
        },
        clampWrapWidth(value) {
            const parsed = parseInt(value, 10);
            if (Number.isNaN(parsed)) return this.CONFIG.DEFAULT_WRAP_WIDTH;
            return Math.min(this.CONFIG.MAX_WRAP_WIDTH, Math.max(this.CONFIG.MIN_WRAP_WIDTH, parsed));
        },
        handleOptionsChange(event) {
            const { name, value, type, id, checked } = event.target;
            if (type === 'radio' && name === 'wrapMode') {
                this.updateState({ wrapMode: value });
            } else if (id === 'wrapChars') {
                this.debounce(() => this.updateState({ wrapWidth: this.clampWrapWidth(value) }));
            } else if (id === 'stripTrailingDigits') {
                this.updateState({ stripTrailingDigits: checked });
            }
        },
        handlePagePaste(event) {
            const pastedText = event.clipboardData?.getData('text/plain');
            if (pastedText && !(event.clipboardData?.files?.length > 0)) {
                event.preventDefault();
                this.updateState({ rawText: pastedText });
                this.copyToClipboard();
            }
        },
        updateState(newState) {
            this.state = { ...this.state, ...newState };
            this.render();
        },
        render() {
            this.dom.charCountContainer.classList.toggle('visible', this.state.wrapMode === 'fixed');
            if (this.dom.inputText.value !== this.state.rawText) {
                this.dom.inputText.value = this.state.rawText;
            }
            const cleanedText = this.cleanFootnotes(this.state.rawText, this.state.stripTrailingDigits);
            this.dom.outputText.value = this.formatText(cleanedText, this.state.wrapMode, this.state.wrapWidth);
        },
        cleanFootnotes(text, stripTrailingDigits = false) {
            let result = text.replace(this.CONFIG.REGEX.FOOTNOTE, '');
            if (stripTrailingDigits) {
                result = result.replace(this.CONFIG.REGEX.TRAILING_DIGIT_FOOTNOTE, '$1');
            }
            return result;
        },
        formatText(text, mode, width) {
            if (!text) return '';
            switch (mode) {
                case 'sentence':
                    return text.replace(this.CONFIG.REGEX.WHITESPACE, ' ').trim().replace(this.CONFIG.REGEX.SENTENCE_END, '$1\n\n').trim();
                case 'reflow':
                    return text.split(this.CONFIG.REGEX.PARAGRAPH_BREAK).map(p => p.trim().replace(this.CONFIG.REGEX.LINE_BREAK, ' ')).filter(Boolean).join('\n\n');
                case 'fixed': {
                    const safeWidth = this.clampWrapWidth(width);
                    const singleLine = text.replace(this.CONFIG.REGEX.WHITESPACE, '');
                    if (!singleLine) return '';
                    const chars = Array.from(singleLine);
                    const lines = [];
                    for (let i = 0; i < chars.length; i += safeWidth) {
                        lines.push(chars.slice(i, i + safeWidth).join(''));
                    }
                    return lines.join('\n');
                }
                default:
                    return text;
            }
        },
        copyToClipboard() {
            const textToCopy = this.dom.outputText.value;
            if (!textToCopy) {
                this.showNotification('請輸入文字內容！');
                return;
            }
            navigator.clipboard.writeText(textToCopy).then(() => {
                this.showNotification('已複製 ✓');
            }).catch(err => {
                console.error('文字複製失敗:', err);
                this.showNotification('複製失敗，請手動選取複製。', 4000);
            });
        },
        debounce(func) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = setTimeout(func, this.CONFIG.DEBOUNCE_DELAY);
        }
    };

    /**
     * ----------------------------------------------------------------
     * ImageTool: 圖片圓角工具模組
     * ----------------------------------------------------------------
     */
    const ImageTool = {
        dom: {},
        ctx: null,
        currentBlob: null,
        previewObjectURL: null,
        downloadObjectURL: null,
        showNotification: null,
        init(showNotificationCallback) {
            this.showNotification = showNotificationCallback;
            this.cacheDOM();
            this.bindEvents();
            this.resetUI();
        },
        cacheDOM() {
            this.dom = {
                panel: document.getElementById('imageTool'),
                inputSection: document.getElementById('image-input-section'),
                uploadLabel: document.getElementById('image-upload-label'),
                originalImagePreview: document.getElementById('original-image-preview'),
                canvas: document.getElementById('canvas'),
                imageUploadInput: document.getElementById('image-upload'),
                copyImageButton: document.getElementById('copy-image-button'),
                downloadButton: document.getElementById('download-button'),
                resetButton: document.getElementById('reset-image-button'),
            };
            this.ctx = this.dom.canvas.getContext('2d');
        },
        bindEvents() {
            this.dom.imageUploadInput.addEventListener('change', e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) this.processImage(file);
            });
            this.dom.uploadLabel.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.dom.imageUploadInput.click();
                }
            });
            this.dom.uploadLabel.addEventListener('drop', e => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) this.processImage(e.dataTransfer.files[0]);
            });
            this.dom.copyImageButton.addEventListener('click', () => this.copyImageToClipboard(this.currentBlob, true));
            this.dom.resetButton.addEventListener('click', () => this.resetUI());
            window.addEventListener('beforeunload', () => this.revokeObjectURLs());
        },
        handlePagePaste(event) {
            const imageFile = Array.from(event.clipboardData?.items || []).find(item => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile();
            if (imageFile) {
                event.preventDefault();
                this.processImage(imageFile);
            }
        },
        revokeObjectURLs() {
            if (this.previewObjectURL) {
                URL.revokeObjectURL(this.previewObjectURL);
                this.previewObjectURL = null;
            }
            if (this.downloadObjectURL) {
                URL.revokeObjectURL(this.downloadObjectURL);
                this.downloadObjectURL = null;
            }
        },
        resetUI() {
            this.revokeObjectURLs();
            this.currentBlob = null;
            this.dom.panel.classList.remove('has-result');
            this.dom.inputSection.classList.remove('has-content');
            this.dom.originalImagePreview.src = '';
            this.dom.downloadButton.href = '#';
            this.dom.resetButton.style.display = 'none';
            this.dom.imageUploadInput.value = '';
            this.ctx.clearRect(0, 0, this.dom.canvas.width, this.dom.canvas.height);
            this.dom.canvas.width = 0;
            this.dom.canvas.height = 0;
        },
        async copyImageToClipboard(blob, isManual = false) {
            if (!blob) {
                this.showNotification('請先上傳圖片！');
                return;
            }
            try {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                this.showNotification(isManual ? '圖片已複製 ✓' : '處理完成！已複製 ✓');
            } catch (err) {
                console.error('圖片複製失敗:', err);
                this.showNotification(isManual ? '自動複製失敗，請改用下載按鈕。' : '處理完成！但自動複製失敗，您的瀏覽器可能不支援此操作。', 5000);
            }
        },
        async processImage(imageFile) {
            if (imageFile.type && !imageFile.type.startsWith('image/')) {
                this.showNotification('請選擇有效的圖片檔案！', 4000);
                return;
            }
            const objectURL = URL.createObjectURL(imageFile);
            const img = new Image();
            try {
                img.src = objectURL;
                await img.decode();

                const { naturalWidth: width, naturalHeight: height } = img;
                if (!width || !height) {
                    throw new Error('Invalid image dimensions.');
                }

                this.revokeObjectURLs();
                this.previewObjectURL = objectURL;
                this.dom.originalImagePreview.src = objectURL;
                this.dom.inputSection.classList.add('has-content');
                this.dom.resetButton.style.display = 'inline-flex';

                this.dom.canvas.width = width;
                this.dom.canvas.height = height;

                const strength = 2.5;
                const borderRadius = Math.min(Math.min(width, height) / 2, Math.sqrt(Math.min(width, height)) * strength);

                this.ctx.clearRect(0, 0, width, height);
                this.ctx.save();
                this.ctx.beginPath();
                this.ctx.roundRect(0, 0, width, height, borderRadius);
                this.ctx.closePath();
                this.ctx.clip();
                this.ctx.drawImage(img, 0, 0, width, height);
                this.ctx.restore();

                const blob = await new Promise(resolve => this.dom.canvas.toBlob(resolve, 'image/png'));
                if (!blob) throw new Error('Canvas to Blob conversion failed.');

                this.currentBlob = blob;
                this.downloadObjectURL = URL.createObjectURL(blob);
                this.dom.downloadButton.href = this.downloadObjectURL;

                requestAnimationFrame(() => this.dom.panel.classList.add('has-result'));
                await this.copyImageToClipboard(blob);
            } catch (error) {
                URL.revokeObjectURL(objectURL);
                console.error("圖片處理失敗:", error);
                this.showNotification('無法處理該圖片檔案，請確認檔案是否正常或尺寸未超過瀏覽器限制。', 5000);
                this.resetUI();
            }
        }
    };

    /**
     * ----------------------------------------------------------------
     * VideoTool: 影片內嵌工具模組
     * ----------------------------------------------------------------
     */
    const VideoTool = {
        dom: {},
        showNotification: null,
        init(showNotificationCallback) {
            this.showNotification = showNotificationCallback;
            this.cacheDOM();
            this.bindEvents();
            this.checkUrlType();
            this.updateOutputModeUI();
        },
        getDefaultPlayerBaseUrl() {
            const { protocol, hostname, href } = window.location;
            if ((protocol === 'https:' || protocol === 'http:') && hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
                return new URL('../player/', href).href;
            }
            return 'https://easonyichenge.github.io/player/';
        },
        cacheDOM() {
            const ids = [
                "videoUrlInput", "generateBtn", "resultContainer", "previewFrame", "codeOutput",
                "output-iframe", "output-html",
                "autoplayCheckbox", "loopCheckbox", "showPlayPauseCheckbox", "showBigPlayButtonCheckbox",
                "showRewindCheckbox", "showForwardCheckbox", "showProgressBarCheckbox", "showVolumeCheckbox",
                "showSpeedControlCheckbox", "showPipCheckbox", "showAirplayCheckbox", "showFullscreenCheckbox",
                "showQualityControlCheckbox", "showCaptionsCheckbox", "speedOptionItem", "pipOptionItem", "airplayOptionItem",
                "qualityOptionItem", "captionsOptionItem", "subtitlesSection", "subtitleEntriesContainer", "addSubtitleBtn"
            ];
            this.dom = ids.reduce((acc, id) => {
                acc[id] = document.getElementById(id);
                return acc;
            }, {});
        },
        bindEvents() {
            this.dom.generateBtn.addEventListener("click", this.handleGenerateAndCopy.bind(this));
            this.dom.videoUrlInput.addEventListener("input", this.checkUrlType.bind(this));
            this.dom["output-iframe"].addEventListener("change", this.updateOutputModeUI.bind(this));
            this.dom["output-html"].addEventListener("change", this.updateOutputModeUI.bind(this));
            this.dom.addSubtitleBtn.addEventListener('click', () => this.addSubtitleEntry());
            this.dom.subtitleEntriesContainer.addEventListener('click', this.handleSubtitleActions.bind(this));
        },
        updateOutputModeUI() {
            if (!this.dom.resultContainer.classList.contains("hidden") && this.dom.videoUrlInput.value.trim()) {
                this.handleGenerateAndCopy({ copyToClipboard: false, silentError: true });
            }
        },
        addSubtitleEntry(data = { label: '', lang: '', url: '' }) {
            const entryDiv = document.createElement('div');
            entryDiv.className = 'subtitle-entry';
            entryDiv.innerHTML = `
                <button class="delete-subtitle-btn" title="刪除字幕" aria-label="刪除此字幕項目"><i class="fas fa-trash-alt" aria-hidden="true"></i></button>
                <div class="subtitle-grid">
                    <div class="input-group">
                        <label>語言</label>
                        <input type="text" class="input-like subtitle-label" placeholder="英文, 繁體中文, 日文...">
                    </div>
                    <div class="input-group">
                        <label>代碼</label>
                        <input type="text" class="input-like subtitle-lang" placeholder="en, zh-TW, ja...">
                    </div>
                    <div class="input-group full-width">
                        <label>字幕網址 (.vtt)</label>
                        <input type="url" class="input-like subtitle-url" placeholder="https://...">
                    </div>
                </div>`;
            entryDiv.querySelector('.subtitle-label').value = data.label || '';
            entryDiv.querySelector('.subtitle-lang').value = data.lang || '';
            entryDiv.querySelector('.subtitle-url').value = data.url || '';
            this.dom.subtitleEntriesContainer.appendChild(entryDiv);
        },
        handleSubtitleActions(event) {
            const deleteButton = event.target.closest('.delete-subtitle-btn');
            if (deleteButton) {
                deleteButton.closest('.subtitle-entry').remove();
            }
        },
        handlePagePaste(event) {
            const pastedText = event.clipboardData?.getData('text/plain')?.trim();
            if (parseSafeHttpUrl(pastedText)) {
                event.preventDefault();
                this.dom.videoUrlInput.value = pastedText;
                this.checkUrlType();
                this.dom.videoUrlInput.focus();
            }
        },
        _detectSourceType(rawUrl) {
            const parsed = parseSafeHttpUrl(rawUrl);
            if (!parsed) return { valid: false, type: null, parsedUrl: null, youtubeId: null };
            const youtubeId = this._getYouTubeId(parsed);
            if (youtubeId) return { valid: true, type: 'youtube', parsedUrl: parsed, youtubeId };
            const pathname = parsed.pathname.toLowerCase();
            if (pathname.endsWith('.m3u8')) return { valid: true, type: 'hls', parsedUrl: parsed, youtubeId: null };
            if (pathname.endsWith('.mp4') || pathname.endsWith('.webm')) return { valid: true, type: 'file', parsedUrl: parsed, youtubeId: null };
            return { valid: true, type: null, parsedUrl: parsed, youtubeId: null };
        },
        checkUrlType() {
            const url = this.dom.videoUrlInput.value.trim();
            const { type } = this._detectSourceType(url);
            const isYoutube = type === 'youtube';
            const isHLS = type === 'hls';

            const youtubeOnlyControls = [
                { item: this.dom.pipOptionItem, checkbox: this.dom.showPipCheckbox },
                { item: this.dom.airplayOptionItem, checkbox: this.dom.showAirplayCheckbox },
                { item: this.dom.qualityOptionItem, checkbox: this.dom.showQualityControlCheckbox },
            ];

            youtubeOnlyControls.forEach(({ item, checkbox }) => {
                item.classList.toggle("disabled", isYoutube);
                checkbox.disabled = isYoutube;
                if (isYoutube) checkbox.checked = false;
            });

            this.dom.subtitlesSection.classList.toggle("disabled", isYoutube);
            this.dom.captionsOptionItem.classList.toggle("disabled", !isYoutube);
            this.dom.showCaptionsCheckbox.disabled = !isYoutube;
            if (!isYoutube) this.dom.showCaptionsCheckbox.checked = false;

            if (!isYoutube) {
                this.dom.qualityOptionItem.classList.toggle("disabled", !isHLS);
                this.dom.showQualityControlCheckbox.disabled = !isHLS;
                if (!isHLS) this.dom.showQualityControlCheckbox.checked = false;
            }
        },
        handleGenerateAndCopy({ copyToClipboard = true, silentError = false } = {}) {
            const notifyError = msg => { if (!silentError) this.showError(msg); };
            const rawUrl = this.dom.videoUrlInput.value.trim();
            if (!rawUrl) {
                notifyError("請輸入影片網址！");
                return;
            }

            const { valid, type, parsedUrl, youtubeId } = this._detectSourceType(rawUrl);
            if (!valid) {
                notifyError("請輸入有效的 http:// 或 https:// 影片網址。");
                return;
            }
            if (!type) {
                notifyError("無法識別的網址格式。請確認路徑結尾為 .mp4、.webm、.m3u8 或為有效的 YouTube 連結。");
                return;
            }

            const playerOptions = this._getPlayerOptions(type === 'youtube');
            if (playerOptions.incompleteSubtitle) {
                notifyError("請完整填寫每組字幕的語言、代碼與網址，或刪除未完成的字幕列。");
                return;
            }
            if (playerOptions.invalidSubtitle) {
                notifyError("字幕網址格式無效，請確認所有字幕網址皆為有效的 http:// 或 https:// 連結。");
                return;
            }

            const isIframe = this.dom["output-iframe"].checked;
            let code;
            let previewHtml = null;
            let configuredBaseUrl = null;
            if (isIframe) {
                configuredBaseUrl = this.getDefaultPlayerBaseUrl();
                code = this._getIframeEmbedCode(configuredBaseUrl, parsedUrl.href, playerOptions);
            } else {
                previewHtml = this._getTemplate(type, parsedUrl.href, playerOptions, youtubeId);
                code = previewHtml;
            }

            this.dom.codeOutput.value = code;
            this.dom.resultContainer.classList.remove("hidden");
            this.renderPreview({ isIframe, configuredBaseUrl, videoUrl: parsedUrl.href, options: playerOptions, html: previewHtml });

            if (copyToClipboard) {
                navigator.clipboard.writeText(code).then(() => {
                    this.showNotification("程式碼已複製 ✓");
                }).catch(err => {
                    this.showError("複製失敗: " + err);
                });
            }
        },
        renderPreview({ isIframe, configuredBaseUrl, videoUrl, options, html }) {
            const frame = this.dom.previewFrame;
            if (!frame) return;
            if (!isIframe) {
                frame.removeAttribute("src");
                frame.srcdoc = html;
                return;
            }
            frame.removeAttribute("srcdoc");
            const params = this._buildEmbedSearchParams(videoUrl, options);
            const { protocol, hostname, href } = window.location;
            let previewBase = configuredBaseUrl;
            if (protocol === "file:") {
                previewBase = new URL("../player/index.html", href).href;
            } else if ((protocol === "http:" || protocol === "https:") && (hostname === "localhost" || hostname === "127.0.0.1")) {
                previewBase = new URL("../player/", href).href;
            }
            const previewUrl = new URL(previewBase);
            previewUrl.search = params.toString();
            frame.src = previewUrl.href;
        },
        _buildEmbedSearchParams(videoUrl, options) {
            const params = new URLSearchParams();
            params.set('url', videoUrl);
            if (options.autoplay) params.set('autoplay', '1');
            if (options.loop) params.set('loop', '1');

            const controlTokens = [
                ['showPlayPause', 'play'],
                ['showBigPlayButton', 'big'],
                ['showRewind', 'rw'],
                ['showForward', 'fw'],
                ['showProgressBar', 'bar'],
                ['showVolume', 'vol'],
                ['showSpeedControl', 'spd'],
                ['showQualityControl', 'ql'],
                ['showCaptions', 'cc'],
                ['showPip', 'pip'],
                ['showAirplay', 'air'],
                ['showFullscreen', 'fs'],
            ].filter(([key]) => options[key]).map(([, token]) => token);

            if (controlTokens.length > 0) {
                params.set('c', controlTokens.join(','));
            }
            if (options.showSubtitles && options.subtitles.length > 0) {
                params.set('sub', JSON.stringify(options.subtitles.map(t => [t.label, t.srclang, t.src])));
            }
            return params;
        },
        _getIframeEmbedCode(baseUrl, videoUrl, options) {
            const embedUrl = new URL(baseUrl);
            embedUrl.search = this._buildEmbedSearchParams(videoUrl, options).toString();
            return `<iframe src="${escapeHTML(embedUrl.href)}" style="width:100%;max-width:1200px;aspect-ratio:16/9;border:0;border-radius:24px;display:block;margin:0 auto;" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
        },
        _getPlayerOptions(isYoutube) {
            const subtitleEntries = this.dom.subtitleEntriesContainer.querySelectorAll('.subtitle-entry');
            let incompleteSubtitle = false;
            let invalidSubtitle = false;

            const subtitles = isYoutube ? [] : Array.from(subtitleEntries).map(entry => {
                const label = entry.querySelector('.subtitle-label').value.trim();
                const srclang = entry.querySelector('.subtitle-lang').value.trim();
                const rawSrc = entry.querySelector('.subtitle-url').value.trim();
                if (!label && !srclang && !rawSrc) return null;
                if (!label || !srclang || !rawSrc) {
                    incompleteSubtitle = true;
                    return null;
                }
                const parsedSrc = parseSafeHttpUrl(rawSrc);
                if (!parsedSrc) {
                    invalidSubtitle = true;
                    return null;
                }
                return { label, srclang, src: parsedSrc.href };
            }).filter(Boolean);

            const options = {
                subtitles,
                incompleteSubtitle,
                invalidSubtitle,
                speedOptions: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
            };

            const checkboxes = [
                "autoplay", "loop", "showPlayPause", "showBigPlayButton", "showRewind", "showForward",
                "showProgressBar", "showVolume", "showSpeedControl", "showPip", "showAirplay",
                "showFullscreen", "showQualityControl", "showCaptions"
            ];

            checkboxes.forEach(key => {
                const checkbox = this.dom[`${key}Checkbox`];
                if (key === "showCaptions") {
                    options[key] = isYoutube ? checkbox.checked : false;
                } else {
                    options[key] = isYoutube && ["showPip", "showAirplay", "showQualityControl"].includes(key) ? false : checkbox.checked;
                }
            });

            options.showSubtitles = isYoutube ? false : subtitles.length > 0;

            return options;
        },
        _getYouTubeId(urlOrParsed) {
            const parsed = urlOrParsed instanceof URL ? urlOrParsed : parseSafeHttpUrl(urlOrParsed);
            if (!parsed) return null;
            const host = parsed.hostname.toLowerCase();
            let candidateId = null;

            if (host === 'youtu.be') {
                candidateId = parsed.pathname.slice(1).split('/')[0];
            } else if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com')) {
                candidateId = parsed.searchParams.get('v');
                if (!candidateId) {
                    const match = parsed.pathname.match(/^\/(?:embed|v|shorts|live)\/([^/?#]+)/);
                    candidateId = match ? match[1] : null;
                }
            }

            return (candidateId && /^[a-zA-Z0-9_-]{11}$/.test(candidateId)) ? candidateId : null;
        },
        showError(message) {
            if (this.showNotification) {
                this.showNotification(message, 4000);
            }
            if (this.dom.previewFrame) {
                this.dom.previewFrame.removeAttribute("src");
                this.dom.previewFrame.removeAttribute("srcdoc");
            }
            this.dom.resultContainer.classList.add("hidden");
        },
        _getTemplate(type, url, options, youtubeId = '') {
            const { autoplay, loop, showPlayPause, showRewind, showForward, showProgressBar, showVolume, showSpeedControl, speedOptions, showPip, showAirplay, showFullscreen, showSubtitles, subtitles, showQualityControl, showCaptions, showBigPlayButton } = options;

            const isYoutube = type === 'youtube';
            const videoId = isYoutube ? (youtubeId || this._getYouTubeId(url)) : '';
            const speedListHTML = (!isYoutube && showSpeedControl) ? speedOptions.map(speed => `<li role="none"><button type="button" class="menu-option${speed === 1 ? ' active' : ''}" role="menuitemradio" aria-checked="${speed === 1}" data-speed="${speed}"><i class="fas fa-check menu-check" aria-hidden="true"></i><span class="menu-option-label">${speed === 1 ? '正常' : `${speed}x`}</span></button></li>`).join('\n') : '';
            const trackElementsHTML = showSubtitles ? subtitles.map(track => `<track kind="captions" label="${escapeHTML(track.label)}" srclang="${escapeHTML(track.srclang)}" src="${escapeHTML(track.src)}">`).join('\n    ') : '';
            const captionListHTML = showSubtitles ? subtitles.map(track => `<li role="none"><button type="button" class="menu-option" role="menuitemradio" aria-checked="false" data-lang="${escapeHTML(track.srclang)}"><i class="fas fa-check menu-check" aria-hidden="true"></i><span class="menu-option-label">${escapeHTML(track.label)}</span></button></li>`).join('\n') : '';

            const hasStaticSettings = (!isYoutube && showSpeedControl) || showPip || showSubtitles || showQualityControl;
            const hasSettings = hasStaticSettings || showAirplay || (isYoutube && (showSpeedControl || showCaptions));
            const controlsHidden = !showPlayPause && !showRewind && !showForward && !showProgressBar && !showVolume && !hasSettings && !showFullscreen;

            const playerHTML = `
<div class="player hide-controls ${type === 'youtube' ? 'is-youtube' : ''} ${controlsHidden ? 'controls-completely-disabled' : ''}" id="player">
    ${type === 'youtube' ? `<iframe id="youtube-player" title="YouTube video player" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>` : `<video id="video" preload="metadata" playsinline webkit-playsinline ${autoplay ? "autoplay muted" : ""} ${loop ? "loop" : ""}>${trackElementsHTML}</video>`}
    <div class="player-shadow"></div>
    <button id="bigPlay" class="big-play-button" aria-label="播放" ${!showBigPlayButton ? 'style="display:none;"' : ''}><i class="fas fa-play" aria-hidden="true"></i></button>
    <div class="overlay" id="overlay">
        <div class="seek-indicator" id="rewindIndicator"><i class="fas fa-backward" aria-hidden="true"></i></div>
        <div class="seek-indicator" id="forwardIndicator"><i class="fas fa-forward" aria-hidden="true"></i></div>
    </div>
    <div class="controls" ${controlsHidden ? 'style="display:none;"' : ""}>
        <div class="row">
             <div class="progress-container">
                <button type="button" id="liveBadge" class="live-badge" title="跳至最新直播" aria-label="直播中，點擊跳至最新進度" style="display:none;"><span class="live-dot" aria-hidden="true"></span><span>LIVE</span></button>
                <div class="time" id="current" ${!showProgressBar ? 'style="display:none;"' : ""}>0:00</div>
                <div class="progress" id="progress" ${!showProgressBar ? 'style="display:none;"' : ""}>
                    <div class="progress__buffer" id="bufferBar"></div>
                    <div class="progress__bar" id="progressBar"></div>
                </div>
                <div class="time" id="duration" ${!showProgressBar ? 'style="display:none;"' : ""}>0:00</div>
            </div>
            <button id="rewindBtn" title="倒退 10 秒" aria-label="倒退 10 秒" ${!showRewind ? 'style="display:none;"' : ""}><i class="fas fa-rotate-left" aria-hidden="true"></i></button>
            <button id="play" title="播放/暫停" aria-label="播放/暫停" ${!showPlayPause ? 'style="display:none;"' : ""}><i class="fas fa-play" aria-hidden="true"></i></button>
            <button id="forwardBtn" title="快轉 10 秒" aria-label="快轉 10 秒" ${!showForward ? 'style="display:none;"' : ""}><i class="fas fa-rotate-right" aria-hidden="true"></i></button>
            <div class="spacer"></div>
            <button id="mute" title="靜音" aria-label="靜音" ${!showVolume ? 'style="display:none;"' : ""}><i class="fas fa-volume-up" aria-hidden="true"></i></button>
            <div class="settings-container" id="settingsContainer" ${!hasStaticSettings ? 'style="display:none;"' : ""}>
                <div class="settings-menu" id="settingsMenu" role="menu" aria-label="播放設定" aria-hidden="true">
                    <div class="settings-menu-panel settings-main-panel active" data-panel-id="main">
                        <ul class="settings-list" role="none">
                            <li id="speedMenuEntry" role="none" ${(!showSpeedControl || isYoutube) ? 'style="display:none;"' : ""}>
                                <button type="button" class="menu-item" role="menuitem" data-action="panel" data-panel="speed">
                                    <span class="menu-item-label"><i class="fas fa-gauge-high" aria-hidden="true"></i><span>播放速度</span></span>
                                    <span class="menu-item-value"><span class="value">正常</span><i class="fas fa-chevron-right" aria-hidden="true"></i></span>
                                </button>
                            </li>
                            <li id="qualityMenuEntry" role="none" ${!showQualityControl ? 'style="display:none;"' : ""}>
                                <button type="button" class="menu-item" role="menuitem" data-action="panel" data-panel="quality">
                                    <span class="menu-item-label"><i class="fas fa-sliders" aria-hidden="true"></i><span>畫質</span></span>
                                    <span class="menu-item-value"><span class="value">自動</span><i class="fas fa-chevron-right" aria-hidden="true"></i></span>
                                </button>
                            </li>
                            <li id="captionsMenuEntry" role="none" ${!showSubtitles ? 'style="display:none;"' : ""}>
                                <button type="button" class="menu-item" role="menuitem" data-action="panel" data-panel="captions">
                                    <span class="menu-item-label"><i class="fas fa-closed-captioning" aria-hidden="true"></i><span>字幕</span></span>
                                    <span class="menu-item-value"><span class="value">關閉</span><i class="fas fa-chevron-right" aria-hidden="true"></i></span>
                                </button>
                            </li>
                            <li id="pipMenuEntry" role="none" ${!showPip ? 'style="display:none;"' : ""}>
                                <button type="button" class="menu-item" role="menuitem" data-action="pip">
                                    <span class="menu-item-label"><i class="fas fa-up-right-from-square" aria-hidden="true"></i><span>畫中畫</span></span>
                                </button>
                            </li>
                            <li id="airplayMenuEntry" class="airplay-option" role="none" style="display:none;">
                                <button type="button" class="menu-item" role="menuitem" data-action="airplay">
                                    <span class="menu-item-label"><i class="fas fa-broadcast-tower" aria-hidden="true"></i><span>AirPlay</span></span>
                                </button>
                            </li>
                        </ul>
                    </div>
                    <div class="settings-menu-panel" data-panel-id="speed">
                        <div class="panel-header"><button type="button" class="menu-back-btn" data-action="back"><i class="fas fa-chevron-left" aria-hidden="true"></i><span>播放速度</span></button></div>
                        <ul class="panel-options-list" id="speedOptionsList" role="none">${speedListHTML}</ul>
                    </div>
                    <div class="settings-menu-panel" data-panel-id="quality">
                        <div class="panel-header"><button type="button" class="menu-back-btn" data-action="back"><i class="fas fa-chevron-left" aria-hidden="true"></i><span>畫質</span></button></div>
                        <ul class="panel-options-list" id="qualityOptionsList" role="none">
                            <li role="none"><button type="button" class="menu-option active" role="menuitemradio" aria-checked="true" data-level="-1"><i class="fas fa-check menu-check" aria-hidden="true"></i><span class="menu-option-label">自動</span></button></li>
                        </ul>
                    </div>
                    <div class="settings-menu-panel" data-panel-id="captions">
                        <div class="panel-header"><button type="button" class="menu-back-btn" data-action="back"><i class="fas fa-chevron-left" aria-hidden="true"></i><span>字幕</span></button></div>
                        <ul class="panel-options-list" id="captionOptionsList" role="none">
                            <li role="none"><button type="button" class="menu-option active" role="menuitemradio" aria-checked="true" data-lang="off"><i class="fas fa-check menu-check" aria-hidden="true"></i><span class="menu-option-label">關閉</span></button></li>
                            ${captionListHTML}
                        </ul>
                    </div>
                </div>
                <button type="button" id="settingsBtn" title="設定" aria-label="設定" aria-haspopup="menu" aria-expanded="false" aria-controls="settingsMenu"><i class="fas fa-cog" aria-hidden="true"></i></button>
            </div>
            <button id="fullscreen" title="全螢幕" aria-label="全螢幕" ${!showFullscreen ? 'style="display:none;"' : ""}><i class="fas fa-expand" aria-hidden="true"></i></button>
        </div>
    </div>
</div>`;
            const script = isYoutube
                ? VideoTool_getYoutubeScript(videoId, autoplay, loop, showProgressBar, showSpeedControl, showCaptions)
                : VideoTool_getFileHlsScript(type, url, { hasStaticSettings, showAirplay, showQualityControl, showProgressBar });

            return `<!doctype html>
<html lang="zh-Hant">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <title>Player</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    ${type === 'hls' ? '<script src="https://cdn.jsdelivr.net/npm/hls.js@1"><\/script>' : ''}
    ${VideoTool_PLAYER_CSS}
    <script>
        try {
            document.title = window.parent.document.title;
        } catch (e) {
            console.warn("無法獲取父層頁面標題，可能因為跨網域限制。");
        }
    <\/script>
</head>
<body>
    ${playerHTML}
    ${script}
</body>
</html>`;
        },
    };

    const VideoTool_PLAYER_CSS = `
<style>
    @import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@500&display=swap');
    :root { --player-accent-color: #fff; }
    html, body { margin: 0; padding: 0; background: transparent; font-family: 'Quicksand', sans-serif; overflow-y: hidden; }
    * { box-sizing: border-box; }
    .player { position: relative; width: 100%; max-width: 1200px; background: transparent; border-radius: 24px; overflow: hidden; margin: 0 auto; -webkit-tap-highlight-color: transparent; }
    .player.is-embedded { height: 100%; max-width: none; }
    .player.is-embedded video, .player.is-embedded #youtube-player { object-fit: contain; }
    .player.is-youtube { aspect-ratio: 16 / 9; display: grid; background: transparent; }
    video, #youtube-player { width: 100%; height: 100%; display: block; background: transparent; transform: translateZ(0); grid-area: 1 / 1; border: 0; border-radius: 24px; }
    .controls { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; justify-content: flex-end; padding: 12px; transition: opacity .3s; border-radius: 0 0 24px 24px; z-index: 3; color: var(--player-accent-color); }
    .hide-controls .controls { opacity: 0; pointer-events: none; }
    .player:not(.hide-controls):not(.controls-completely-disabled) .player-shadow { opacity: 1; }
    .player.hide-controls { cursor: none; }
    .row { display: flex; align-items: center; gap: 10px; padding: 6px 10px; flex-wrap: wrap; }
    .progress-container { display: flex; align-items: center; flex-basis: 100%; order: -1; min-width: 0; gap: 10px; }
    .progress { flex-grow: 1; height: 6px; border-radius: 999px; background: rgba(255, 255, 255, .35); cursor: ew-resize; position: relative; }
    .progress__bar, .progress__buffer { position: absolute; inset: 0 auto 0 0; width: 0; border-radius: inherit; }
    .progress__bar { background: var(--player-accent-color); }
    .progress__buffer { background: rgba(255, 255, 255, .5); }
    :where(.controls button, .controls .time) { background: transparent; border: none; color: inherit; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; border-radius: 50%; padding: 8px; transition: opacity .2s; }
    :where(.controls button) { flex-shrink: 0; }
    :where(.controls button:hover) { opacity: .8; }
    .spacer { flex-grow: 1; }
    :where(.controls .time) { font-variant-numeric: tabular-nums; font-size: 14px; padding: 4px 8px; cursor: default; }
    :where(.controls .time:hover) { opacity: 1; }
    .controls .live-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.14); font-family: inherit; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; line-height: 1; color: var(--player-accent-color); }
    .controls .live-badge .live-dot { width: 7px; height: 7px; border-radius: 50%; background: #ff3b30; flex-shrink: 0; }
    .controls .live-badge.is-behind-live .live-dot { background: rgba(255, 255, 255, 0.5); }
    .player.is-live .progress.is-unseekable { cursor: default; }
    .overlay { position: absolute; inset: 0; display: grid; place-items: center; z-index: 2; pointer-events: none; }
    .big-play-button { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); background: transparent; color: var(--player-accent-color); font-size: 48px; display: grid; place-items: center; pointer-events: auto; border: none; border-radius: 50%; padding: 16px; cursor: pointer; z-index: 2; transition: transform .2s, opacity .3s; }
    .big-play-button:hover { transform: translate(-50%, -50%) scale(1.1); }
    .player.is-playing .big-play-button { opacity: 0; pointer-events: none; }
    .seek-indicator { position: absolute; font-size: 40px; color: var(--player-accent-color); background: transparent; border-radius: 50%; padding: 18px 22px; display: grid; place-items: center; opacity: 0; transform: scale(.8); }
    .seek-indicator.show { animation: seek-fade .6s ease-in-out; }
    @keyframes seek-fade { 0% { opacity: 0; transform: scale(.8); } 20% { opacity: 1; transform: scale(1.1); } 80% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(.9); } }
    .settings-container { position: relative; }
    .settings-menu { position: absolute; bottom: calc(100% + 10px); right: 0; background: rgba(28, 28, 30, 0.9); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px); border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 14px; width: min(260px, calc(100vw - 32px)); max-height: min(300px, calc(100vh - 76px)); display: none; flex-direction: column; overflow: hidden; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.38); }
    .settings-menu.show { display: flex; animation: menuFadeIn .16s cubic-bezier(0.25, 0.1, 0.25, 1); }
    @keyframes menuFadeIn { from { opacity: 0; transform: translateY(6px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
    .settings-menu-panel { display: none; flex-direction: column; width: 100%; min-height: 0; max-height: 100%; }
    .settings-menu-panel.active { display: flex; animation: panelIn .16s cubic-bezier(0.25, 0.1, 0.25, 1); }
    @keyframes panelIn { from { opacity: 0; transform: translateX(8px); } to { opacity: 1; transform: translateX(0); } }
    .settings-menu ul { list-style: none; padding: 5px; margin: 0; }
    .settings-menu .panel-header { flex-shrink: 0; padding: 5px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
    .settings-menu .panel-options-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; }
    .settings-menu .menu-item, .settings-menu .menu-option, .settings-menu .menu-back-btn { width: 100%; border-radius: 9px; padding: 9px 11px; font-family: inherit; font-size: 14px; font-weight: 500; color: var(--player-accent-color); background: transparent; border: none; display: flex; align-items: center; gap: 10px; cursor: pointer; text-align: left; transition: background-color .15s ease; }
    .settings-menu .menu-item { justify-content: space-between; }
    .settings-menu .menu-option, .settings-menu .menu-back-btn { justify-content: flex-start; }
    .settings-menu .menu-back-btn { font-weight: 600; }
    .settings-menu .menu-item:hover, .settings-menu .menu-option:hover, .settings-menu .menu-back-btn:hover { background: rgba(255, 255, 255, 0.14); opacity: 1; }
    .settings-menu .menu-item:focus-visible, .settings-menu .menu-option:focus-visible, .settings-menu .menu-back-btn:focus-visible { outline: 2px solid #3e9cff; outline-offset: -2px; }
    .settings-menu .menu-item-label { display: inline-flex; align-items: center; gap: 9px; }
    .settings-menu .menu-item-label i { width: 16px; text-align: center; opacity: 0.85; font-size: 13px; }
    .settings-menu .menu-item-value { display: inline-flex; align-items: center; gap: 6px; color: rgba(255, 255, 255, 0.65); font-size: 13px; }
    .settings-menu .menu-item-value i, .settings-menu .menu-back-btn i { font-size: 11px; opacity: 0.75; }
    .settings-menu .menu-check { width: 14px; font-size: 12px; opacity: 0; color: #3e9cff; flex-shrink: 0; }
    .settings-menu .menu-option.active { color: #3e9cff; font-weight: 600; }
    .settings-menu .menu-option.active .menu-check { opacity: 1; }
    .airplay-option { display: none; }
    .player-shadow { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.4); transition: opacity .3s; pointer-events: none; z-index: 1; opacity: 0; border-radius: 24px; }
    .panel-options-list::-webkit-scrollbar { width: 8px; }
    .panel-options-list::-webkit-scrollbar-track { background: transparent; }
    .panel-options-list::-webkit-scrollbar-thumb { background-color: #424245; border-radius: 8px; }
    .panel-options-list::-webkit-scrollbar-thumb:hover { background-color: #5a5a5e; }
    @media (max-width: 500px) {
      .big-play-button { display: none; }
    }
</style>
`;

    function VideoTool_getFileHlsScript(type, url, menuConfig = {}) {
        const safeType = serializeForInlineScript(type);
        const safeUrl = serializeForInlineScript(url);
        const hasStaticSettings = Boolean(menuConfig.hasStaticSettings);
        const showAirplay = Boolean(menuConfig.showAirplay);
        const showQualityControl = Boolean(menuConfig.showQualityControl);
        const showProgressBar = Boolean(menuConfig.showProgressBar);
        return `<script>
    const player = document.getElementById('player'), video = document.getElementById('video'), playBtn = document.getElementById('play'), bigPlayBtn = document.getElementById('bigPlay'), rewindBtn = document.getElementById('rewindBtn'), forwardBtn = document.getElementById('forwardBtn'), liveBadge = document.getElementById('liveBadge'), muteBtn = document.getElementById('mute'), fsBtn = document.getElementById('fullscreen'), progress = document.getElementById('progress'), progressBar = document.getElementById('progressBar'), bufferBar = document.getElementById('bufferBar'), curEl = document.getElementById('current'), durEl = document.getElementById('duration'), rewindIndicator = document.getElementById('rewindIndicator'), forwardIndicator = document.getElementById('forwardIndicator'), playIcon = playBtn?.querySelector('i'), muteIcon = muteBtn?.querySelector('i'), fsIcon = fsBtn?.querySelector('i');
    const isEmbedded = (() => { try { return window.self !== window.top; } catch { return true; } })();
    if (isEmbedded) { document.documentElement.style.height = '100%'; document.body.style.height = '100%'; player.classList.add('is-embedded'); }
    let hls, isHlsLive = false, isScrubbing = false, lastTap = 0, singleTapTimer, controlsTimeout, seekIndicatorTimer;
    let isAutoplayInitial = video.autoplay;
    document.addEventListener('contextmenu', e => e.preventDefault());
    const hidePlayerControls = () => { if (!video.paused && !menuController.isOpen()) player.classList.add('hide-controls'); }, showPlayerControls = () => { clearTimeout(controlsTimeout); player.classList.remove('hide-controls'); if (!video.paused && !menuController.isOpen()) { controlsTimeout = setTimeout(hidePlayerControls, 3000); } };
    const togglePlay = () => video.paused ? video.play().catch(() => {}) : video.pause();
    const isLiveStream = () => isHlsLive || video.duration === Infinity;
    const getSeekableRange = () => { if (!video.seekable || video.seekable.length === 0) return null; const start = video.seekable.start(0), end = video.seekable.end(video.seekable.length - 1); return (isFinite(start) && isFinite(end) && end - start > 1) ? { start, end } : null; };
    const getLiveEdge = () => { const range = getSeekableRange(); if (hls && Number.isFinite(hls.liveSyncPosition)) return range ? Math.min(hls.liveSyncPosition, range.end) : hls.liveSyncPosition; return range ? range.end : null; };
    const jumpToLive = () => { const liveEdge = getLiveEdge(); if (liveEdge !== null) video.currentTime = liveEdge; if (video.paused) video.play().catch(() => {}); };
    const seek = (seconds) => { if (isFinite(video.duration)) { video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds)); return; } const range = getSeekableRange(); if (range) video.currentTime = Math.max(range.start, Math.min(range.end, video.currentTime + seconds)); };
    const toggleMute = () => video.muted = !video.muted;
    const toggleFullscreen = () => { if (document.fullscreenElement) { document.exitFullscreen(); } else if (player.requestFullscreen) { player.requestFullscreen(); } else if (video.webkitEnterFullscreen) { video.webkitEnterFullscreen(); } };
    const togglePip = () => document.pictureInPictureElement ? document.exitPictureInPicture() : video.requestPictureInPicture?.();
    const toggleAirplay = () => video.webkitShowPlaybackTargetPicker?.();
    const createMenuOptionItem = (labelText, datasetProps, isActive) => {
        const li = document.createElement('li'); li.setAttribute('role', 'none');
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'menu-option' + (isActive ? ' active' : ''); btn.setAttribute('role', 'menuitemradio'); btn.setAttribute('aria-checked', String(Boolean(isActive)));
        Object.entries(datasetProps).forEach(([k, v]) => { btn.dataset[k] = String(v); });
        const check = document.createElement('i'); check.className = 'fas fa-check menu-check'; check.setAttribute('aria-hidden', 'true');
        const span = document.createElement('span'); span.className = 'menu-option-label'; span.textContent = labelText;
        btn.appendChild(check); btn.appendChild(span); li.appendChild(btn);
        return li;
    };
    const menuController = (() => {
        const settingsContainer = document.getElementById('settingsContainer'), settingsBtn = document.getElementById('settingsBtn'), settingsMenu = document.getElementById('settingsMenu'), airplayEntry = document.getElementById('airplayMenuEntry'), qualityList = document.getElementById('qualityOptionsList');
        if (!settingsContainer || !settingsBtn || !settingsMenu) return { isOpen: () => false, open: () => {}, close: () => {}, setAirplayAvailable: () => {}, setQualityLevels: () => {} };
        const isOpen = () => settingsMenu.classList.contains('show');
        const showPanel = (panelId) => { settingsMenu.querySelectorAll('.settings-menu-panel').forEach(p => { const active = p.dataset.panelId === panelId; p.classList.toggle('active', active); if (active) { const list = p.querySelector('.panel-options-list'); if (list) list.scrollTop = 0; } }); };
        const open = (panelId = 'main') => { showPanel(panelId); settingsMenu.classList.add('show'); settingsMenu.setAttribute('aria-hidden', 'false'); settingsBtn.setAttribute('aria-expanded', 'true'); showPlayerControls(); };
        const close = ({ restoreFocus = false } = {}) => { if (!isOpen()) return; settingsMenu.classList.remove('show'); settingsMenu.setAttribute('aria-hidden', 'true'); settingsBtn.setAttribute('aria-expanded', 'false'); showPanel('main'); if (restoreFocus) settingsBtn.focus(); showPlayerControls(); };
        const setActiveOption = (panelId, activeBtn) => { settingsMenu.querySelectorAll(\`[data-panel-id="\${panelId}"] .menu-option\`).forEach(btn => { const sel = btn === activeBtn; btn.classList.toggle('active', sel); btn.setAttribute('aria-checked', String(sel)); }); };
        const setMainValue = (panelName, valText) => { const val = settingsMenu.querySelector(\`[data-action="panel"][data-panel="\${panelName}"] .value\`); if (val) val.textContent = valText; };
        const setAirplayAvailable = (available) => { if (airplayEntry) airplayEntry.style.display = available ? '' : 'none'; settingsContainer.style.display = (${hasStaticSettings} || available) ? '' : 'none'; if (!available && !${hasStaticSettings}) close(); };
        const setQualityLevels = (levels) => { if (!qualityList) return; qualityList.replaceChildren(); qualityList.appendChild(createMenuOptionItem('自動', { level: -1 }, true)); if (Array.isArray(levels) && levels.length > 1) { levels.forEach((lvl, idx) => qualityList.appendChild(createMenuOptionItem(\`\${lvl.height}p\`, { level: idx }, false))); } };
        settingsBtn.addEventListener('click', (e) => { e.stopPropagation(); isOpen() ? close() : open('main'); });
        settingsMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            if (e.target.closest('[data-action="back"]')) { showPanel('main'); return; }
            const btn = e.target.closest('.menu-item, .menu-option'); if (!btn) return;
            const { action, panel, speed, lang, level } = btn.dataset;
            if (action === 'panel' && panel) { showPanel(panel); }
            else if (action === 'pip') { togglePip(); close(); }
            else if (action === 'airplay') { toggleAirplay(); close(); }
            else if (speed !== undefined) { video.playbackRate = parseFloat(speed); setMainValue('speed', speed === '1' ? '正常' : \`\${speed}x\`); setActiveOption('speed', btn); close(); }
            else if (lang !== undefined) { for (const track of video.textTracks) track.mode = track.language === lang ? 'showing' : 'hidden'; setMainValue('captions', lang === 'off' ? '關閉' : (btn.querySelector('.menu-option-label')?.textContent || '關閉')); setActiveOption('captions', btn); close(); }
            else if (level !== undefined && hls) { const idx = parseInt(level, 10); hls.currentLevel = idx; setMainValue('quality', level === '-1' ? '自動' : \`\${hls.levels[idx]?.height ?? ''}p\`); setActiveOption('quality', btn); close(); }
        });
        document.addEventListener('click', (e) => { if (isOpen() && !e.target.closest('.settings-container')) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.preventDefault(); e.stopPropagation(); close({ restoreFocus: true }); } });
        return { isOpen, open, close, setAirplayAvailable, setQualityLevels };
    })();
    if (${showAirplay} && 'webkitShowPlaybackTargetPicker' in video) {
        video.addEventListener('webkitplaybacktargetavailabilitychanged', (event) => menuController.setAirplayAvailable(event.availability === 'available'));
    }
    const sourceUrl = ${safeUrl};
    if (${safeType} === "hls" && typeof Hls !== 'undefined' && Hls.isSupported()) {
        hls = new Hls();
        hls.loadSource(sourceUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (event, data) => {
            if (!data.fatal) return;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
            else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
            else hls.destroy();
        });
        hls.on(Hls.Events.LEVEL_LOADED, (event, data) => { isHlsLive = Boolean(data?.details?.live); updateTimeAndProgressUI(); });
        if (${showQualityControl}) hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => menuController.setQualityLevels(data.levels));
    } else {
        video.src = sourceUrl;
    }
    if (video.muted && muteIcon) { muteIcon.className = 'fas fa-volume-mute'; }
    const formatTime = (time) => (!isFinite(time) || time < 0) ? "0:00" : \`\${Math.floor(time / 60)}:\${String(Math.floor(time % 60)).padStart(2, "0")}\`;
    const updateTimeAndProgressUI = () => {
        const live = isLiveStream();
        player.classList.toggle('is-live', live);
        if (liveBadge) liveBadge.style.display = live ? 'inline-flex' : 'none';
        if (live) {
            const range = getSeekableRange(), liveEdge = getLiveEdge(), hasStarted = video.played.length > 0 || video.currentTime > 0, behind = (hasStarted && liveEdge !== null) ? Math.max(0, liveEdge - video.currentTime) : 0, isBehindLive = hasStarted && liveEdge !== null && behind > 15;
            liveBadge?.classList.toggle('is-behind-live', isBehindLive);
            progress?.classList.toggle('is-unseekable', !range);
            if (${showProgressBar}) {
                if (durEl) durEl.style.display = 'none';
                if (curEl) curEl.style.display = 'none';
                if (!isScrubbing && progressBar?.style) progressBar.style.width = range ? \`\${Math.min(Math.max((video.currentTime - range.start) / (range.end - range.start), 0), 1) * 100}%\` : '100%';
                if (bufferBar?.style) { if (range && video.buffered.length > 0) bufferBar.style.width = \`\${Math.min(Math.max((video.buffered.end(video.buffered.length - 1) - range.start) / (range.end - range.start), 0), 1) * 100}%\`; else bufferBar.style.width = range ? '0%' : '100%'; }
            }
            return;
        }
        progress?.classList.remove('is-unseekable');
        if (${showProgressBar}) {
            if (curEl) { curEl.style.display = ''; curEl.textContent = formatTime(video.currentTime); }
            if (durEl) { durEl.style.display = ''; durEl.textContent = formatTime(video.duration); }
            if (!isScrubbing && progressBar?.style && video.duration) progressBar.style.width = \`\${video.currentTime / video.duration * 100}%\`;
            if (video.buffered.length > 0 && bufferBar?.style && video.duration) bufferBar.style.width = \`\${video.buffered.end(video.buffered.length - 1) / video.duration * 100}%\`;
        }
    };
    const showSeekIndicator = (indicator) => {
        if (!indicator) return;
        clearTimeout(seekIndicatorTimer);
        indicator.classList.remove("show");
        void indicator.offsetWidth;
        indicator.classList.add("show");
        seekIndicatorTimer = setTimeout(() => indicator.classList.remove("show"), 600);
    };
    video.addEventListener('loadedmetadata', () => { if (!isEmbedded && video.videoWidth && video.videoHeight) player.style.aspectRatio = \`\${video.videoWidth} / \${video.videoHeight}\`; updateTimeAndProgressUI(); });
    video.addEventListener('durationchange', updateTimeAndProgressUI);
    video.addEventListener('timeupdate', updateTimeAndProgressUI);
    video.addEventListener('progress', updateTimeAndProgressUI);
    video.addEventListener('volumechange', () => { if (muteIcon) muteIcon.className = video.muted ? 'fas fa-volume-mute' : 'fas fa-volume-up'; });
    video.addEventListener('play', () => { player.classList.add('is-playing'); if (playIcon) playIcon.className = 'fas fa-pause'; if (isAutoplayInitial) { isAutoplayInitial = false; return; } showPlayerControls(); });
    video.addEventListener('pause', () => { player.classList.remove('is-playing'); if (playIcon) playIcon.className = 'fas fa-play'; showPlayerControls(); });
    playBtn?.addEventListener('click', togglePlay); bigPlayBtn?.addEventListener('click', togglePlay); rewindBtn?.addEventListener('click', () => seek(-10)); forwardBtn?.addEventListener('click', () => seek(10)); liveBadge?.addEventListener('click', jumpToLive); muteBtn?.addEventListener('click', toggleMute); fsBtn?.addEventListener('click', toggleFullscreen);
    player.addEventListener('mousemove', showPlayerControls); player.addEventListener('touchstart', showPlayerControls, { passive: true }); player.addEventListener('mouseleave', hidePlayerControls);
    player.addEventListener('click', (e) => {
        if (e.target.closest('.controls') || e.target.closest('.big-play-button')) return;
        const tapLength = Date.now() - lastTap;
        clearTimeout(singleTapTimer);
        if (tapLength < 300 && tapLength > 0) { const rect = player.getBoundingClientRect(), seekSeconds = e.clientX - rect.left < rect.width / 2 ? -10 : 10; seek(seekSeconds); showSeekIndicator(seekSeconds < 0 ? rewindIndicator : forwardIndicator); } else { singleTapTimer = setTimeout(togglePlay, 300); }
        lastTap = Date.now();
    });
    const scrub = (e) => { const rect = progress.getBoundingClientRect(); if (rect.width <= 0) return; const percent = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1); if (isFinite(video.duration)) { video.currentTime = percent * video.duration; return; } const range = getSeekableRange(); if (range) video.currentTime = range.start + percent * (range.end - range.start); };
    progress?.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return; isScrubbing = true; document.body.style.cursor = "ew-resize"; progress.setPointerCapture(e.pointerId); scrub(e);
        const onPointerMove = (e) => { if (isScrubbing) scrub(e); };
        const onPointerUp = () => { isScrubbing = false; document.body.style.cursor = ""; progress.releasePointerCapture?.(e.pointerId); document.removeEventListener('pointermove', onPointerMove); document.removeEventListener('pointerup', onPointerUp); };
        document.addEventListener('pointermove', onPointerMove); document.addEventListener('pointerup', onPointerUp);
    });
    document.addEventListener('fullscreenchange', () => { if (fsIcon) fsIcon.className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand'; });
    document.addEventListener('keydown', (e) => { if (e.target.closest?.('.settings-menu') || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return; switch (e.key.toLowerCase()) { case " ": e.preventDefault(); togglePlay(); break; case "m": toggleMute(); break; case "f": toggleFullscreen(); break; case "arrowright": seek(5); break; case "arrowleft": seek(-5); break; } });
<\/script>`;
    }

    function VideoTool_getYoutubeScript(videoId, autoplay, loop, showProgressBar = false, showSpeedControl = false, showCaptions = false) {
        const safeVideoId = serializeForInlineScript(videoId);
        const hasProgressBar = Boolean(showProgressBar);
        const hasSpeedControl = Boolean(showSpeedControl);
        const hasCaptionsControl = Boolean(showCaptions);
        return `<script>
    const tag = document.createElement("script"); tag.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(tag);
    const playerContainer = document.getElementById("player"), ytIframe = document.getElementById("youtube-player"), playBtn = document.getElementById("play"), bigPlayBtn = document.getElementById("bigPlay"), rewindBtn = document.getElementById("rewindBtn"), forwardBtn = document.getElementById("forwardBtn"), liveBadge = document.getElementById("liveBadge"), muteBtn = document.getElementById("mute"), fsBtn = document.getElementById("fullscreen"), progress = document.getElementById("progress"), progressBar = document.getElementById("progressBar"), bufferBar = document.getElementById("bufferBar"), curEl = document.getElementById("current"), durEl = document.getElementById("duration"), playIcon = playBtn?.querySelector('i'), muteIcon = muteBtn?.querySelector('i'), fsIcon = fsBtn?.querySelector('i');
    let ytPlayer, progressUpdateInterval, isScrubbing = false, controlsTimeout, isYoutubeLive = false, lastObservedDuration = 0, captionsModuleLoaded = false, youtubeCaptionTracks = [], lastCaptionSignature = '', lastSpeedSignature = '';
    let isAutoplayInitial = ${Boolean(autoplay)};
    const createMenuOptionItem = (labelText, datasetProps, isActive) => {
        const li = document.createElement('li'); li.setAttribute('role', 'none');
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'menu-option' + (isActive ? ' active' : ''); btn.setAttribute('role', 'menuitemradio'); btn.setAttribute('aria-checked', String(Boolean(isActive)));
        Object.entries(datasetProps).forEach(([k, v]) => { btn.dataset[k] = String(v); });
        const check = document.createElement('i'); check.className = 'fas fa-check menu-check'; check.setAttribute('aria-hidden', 'true');
        const span = document.createElement('span'); span.className = 'menu-option-label'; span.textContent = labelText;
        btn.appendChild(check); btn.appendChild(span); li.appendChild(btn);
        return li;
    };
    const getCaptionModuleName = () => { const modules = ytPlayer?.getOptions?.(); if (!Array.isArray(modules)) return null; if (modules.includes('captions')) return 'captions'; if (modules.includes('cc')) return 'cc'; return null; };
    const getTrackKey = (track, index) => \`\${track?.languageCode || ''}:\${track?.kind || ''}:\${index}\`;
    const findTrackKey = (tracks, activeTrack) => {
        if (!activeTrack?.languageCode) return 'off';
        const exactIdx = tracks.findIndex(t => t.languageCode === activeTrack.languageCode && (!activeTrack.kind || t.kind === activeTrack.kind));
        const fallbackIdx = exactIdx >= 0 ? exactIdx : tracks.findIndex(t => t.languageCode === activeTrack.languageCode);
        return fallbackIdx >= 0 ? getTrackKey(tracks[fallbackIdx], fallbackIdx) : 'off';
    };
    const menuController = (() => {
        const settingsContainer = document.getElementById('settingsContainer'), settingsBtn = document.getElementById('settingsBtn'), settingsMenu = document.getElementById('settingsMenu'), speedEntry = document.getElementById('speedMenuEntry'), captionsEntry = document.getElementById('captionsMenuEntry'), speedList = document.getElementById('speedOptionsList'), captionList = document.getElementById('captionOptionsList');
        if (!settingsContainer || !settingsBtn || !settingsMenu) return { isOpen: () => false, open: () => {}, close: () => {}, setSpeedOptions: () => {}, syncSpeedValue: () => {}, setCaptionOptions: () => {} };
        const isOpen = () => settingsMenu.classList.contains('show');
        const showPanel = (panelId) => { settingsMenu.querySelectorAll('.settings-menu-panel').forEach(p => { const active = p.dataset.panelId === panelId; p.classList.toggle('active', active); if (active) { const list = p.querySelector('.panel-options-list'); if (list) list.scrollTop = 0; } }); };
        const open = (panelId = 'main') => { showPanel(panelId); settingsMenu.classList.add('show'); settingsMenu.setAttribute('aria-hidden', 'false'); settingsBtn.setAttribute('aria-expanded', 'true'); showPlayerControls(); };
        const close = ({ restoreFocus = false } = {}) => { if (!isOpen()) return; settingsMenu.classList.remove('show'); settingsMenu.setAttribute('aria-hidden', 'true'); settingsBtn.setAttribute('aria-expanded', 'false'); showPanel('main'); if (restoreFocus) settingsBtn.focus(); showPlayerControls(); };
        const updateSettingsVisibility = () => { const anyVisible = [speedEntry, captionsEntry].some(el => el && el.style.display !== 'none'); settingsContainer.style.display = anyVisible ? '' : 'none'; if (!anyVisible) close(); };
        const setActiveOption = (panelId, activeBtn) => { settingsMenu.querySelectorAll(\`[data-panel-id="\${panelId}"] .menu-option\`).forEach(btn => { const sel = btn === activeBtn; btn.classList.toggle('active', sel); btn.setAttribute('aria-checked', String(sel)); }); };
        const setMainValue = (panelName, valText) => { const val = settingsMenu.querySelector(\`[data-action="panel"][data-panel="\${panelName}"] .value\`); if (val) val.textContent = valText; };
        const syncSpeedValue = (rate) => { const btn = speedList?.querySelector(\`.menu-option[data-speed="\${CSS.escape(String(rate))}"]\`) || null; setMainValue('speed', rate === 1 ? '正常' : \`\${rate}x\`); if (btn) setActiveOption('speed', btn); };
        const setSpeedOptions = (rates, currentRate = 1) => {
            const validRates = Array.isArray(rates) ? rates : [], visible = validRates.length > 1;
            if (speedEntry) speedEntry.style.display = visible ? '' : 'none';
            if (speedList) { speedList.replaceChildren(); if (visible) validRates.forEach(rate => speedList.appendChild(createMenuOptionItem(rate === 1 ? '正常' : \`\${rate}x\`, { speed: rate }, rate === currentRate))); }
            syncSpeedValue(visible ? currentRate : 1);
            if (!visible && settingsMenu.querySelector('.settings-menu-panel.active')?.dataset.panelId === 'speed') showPanel('main');
            updateSettingsVisibility();
        };
        const setCaptionOptions = (tracks, activeKey = 'off') => {
            const validTracks = Array.isArray(tracks) ? tracks : [], visible = validTracks.length > 0;
            if (captionsEntry) captionsEntry.style.display = visible ? '' : 'none';
            if (captionList) {
                captionList.replaceChildren();
                captionList.appendChild(createMenuOptionItem('關閉', { lang: 'off' }, activeKey === 'off'));
                if (visible) validTracks.forEach(track => captionList.appendChild(createMenuOptionItem(track.label, { lang: track.key }, track.key === activeKey)));
            }
            const activeBtn = captionList?.querySelector(\`.menu-option[data-lang="\${CSS.escape(String(activeKey))}"]\`) || null;
            setMainValue('captions', activeKey === 'off' ? '關閉' : (activeBtn?.querySelector('.menu-option-label')?.textContent || '關閉'));
            if (!visible && settingsMenu.querySelector('.settings-menu-panel.active')?.dataset.panelId === 'captions') showPanel('main');
            updateSettingsVisibility();
        };
        settingsBtn.addEventListener('click', (e) => { e.stopPropagation(); isOpen() ? close() : open('main'); });
        settingsMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            if (e.target.closest('[data-action="back"]')) { showPanel('main'); return; }
            const btn = e.target.closest('.menu-item, .menu-option'); if (!btn) return;
            const { action, panel, speed, lang } = btn.dataset;
            if (action === 'panel' && panel) { showPanel(panel); }
            else if (speed !== undefined) { if (!isYoutubeLive) ytPlayer?.setPlaybackRate?.(parseFloat(speed)); setMainValue('speed', speed === '1' ? '正常' : \`\${speed}x\`); setActiveOption('speed', btn); close(); }
            else if (lang !== undefined) {
                const mod = getCaptionModuleName() || 'captions';
                if (lang === 'off') ytPlayer?.setOption?.(mod, 'track', {});
                else { const target = youtubeCaptionTracks.find((t, i) => getTrackKey(t, i) === lang); if (target) { const p = { languageCode: target.languageCode }; if (target.kind) p.kind = target.kind; ytPlayer?.setOption?.(mod, 'track', p); } }
                setMainValue('captions', lang === 'off' ? '關閉' : (btn.querySelector('.menu-option-label')?.textContent || '關閉'));
                setActiveOption('captions', btn); close();
                setTimeout(syncYoutubeCaptionsMenu, 100);
            }
        });
        document.addEventListener('click', (e) => { if (isOpen() && !e.target.closest('.settings-container')) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.preventDefault(); e.stopPropagation(); close({ restoreFocus: true }); } });
        return { isOpen, open, close, setSpeedOptions, syncSpeedValue, setCaptionOptions };
    })();
    const syncYoutubeSpeedMenu = () => {
        if (!${hasSpeedControl}) return;
        if (isYoutubeLive) { if (lastSpeedSignature !== 'live') { lastSpeedSignature = 'live'; menuController.setSpeedOptions([], 1); } return; }
        const rates = ytPlayer?.getAvailablePlaybackRates?.(); if (!Array.isArray(rates)) return;
        const currentRate = ytPlayer?.getPlaybackRate?.() || 1, sig = \`\${rates.join(',')}|\${currentRate}\`;
        if (sig === lastSpeedSignature) return; lastSpeedSignature = sig;
        menuController.setSpeedOptions(rates, currentRate);
    };
    const syncYoutubeCaptionsMenu = () => {
        if (!${hasCaptionsControl} || playerContainer.classList.contains('controls-completely-disabled')) return;
        const mod = getCaptionModuleName(); if (!mod) return;
        const rawTracks = ytPlayer?.getOption?.(mod, 'tracklist'); if (!Array.isArray(rawTracks)) return;
        const activeKey = findTrackKey(rawTracks, ytPlayer?.getOption?.(mod, 'track'));
        const sig = \`\${rawTracks.map((t, i) => \`\${getTrackKey(t, i)}:\${t.displayName || t.name || t.languageName || ''}\`).join('|')}#\${activeKey}\`;
        if (sig === lastCaptionSignature) return; lastCaptionSignature = sig;
        youtubeCaptionTracks = rawTracks;
        menuController.setCaptionOptions(rawTracks.map((track, index) => ({ key: getTrackKey(track, index), label: track.displayName || track.name || track.languageName || track.languageCode || \`字幕 \${index + 1}\` })), activeKey);
    };
    const ensureYoutubeCaptionsModule = () => {
        if (!${hasCaptionsControl} || captionsModuleLoaded || !ytPlayer?.loadModule || playerContainer.classList.contains('controls-completely-disabled')) return;
        captionsModuleLoaded = true;
        try { ytPlayer.loadModule('captions'); } catch {}
        setTimeout(syncYoutubeCaptionsMenu, 250);
    };
    window.onYouTubeIframeAPIReady = () => {
        const params = new URLSearchParams({
            enablejsapi: "1",
            playsinline: "1",
            controls: "0",
            rel: "0",
            iv_load_policy: "3",
            disablekb: "0",
            autoplay: "${autoplay ? 1 : 0}",
            mute: "${autoplay ? 1 : 0}",
            loop: "${loop ? 1 : 0}"
        });
        if (${Boolean(loop)}) params.set("playlist", ${safeVideoId});
        if (window.location.origin && window.location.origin !== "null") {
            params.set("origin", window.location.origin);
        }
        if (ytIframe) {
            ytIframe.src = "https://www.youtube.com/embed/" + encodeURIComponent(${safeVideoId}) + "?" + params.toString();
        }
        ytPlayer = new YT.Player("youtube-player", {
            events: {
                onReady: onPlayerReady,
                onStateChange: onPlayerStateChange,
                onPlaybackRateChange: (e) => { if (${hasSpeedControl} && !isYoutubeLive) menuController.syncSpeedValue(e.data); },
                onApiChange: syncYoutubeCaptionsMenu
            }
        });
    };
    function onPlayerReady() {
        bindEvents();
        updateUI();
        syncYoutubeSpeedMenu();
        syncYoutubeCaptionsMenu();
        progressUpdateInterval = setInterval(updateProgress, 250);
    }
    function onPlayerStateChange(event) {
        const isPlaying = event.data === YT.PlayerState.PLAYING;
        playerContainer.classList.toggle('is-playing', isPlaying);
        if (playIcon) playIcon.className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
        updateMuteIcon();
        if (isPlaying) { ensureYoutubeCaptionsModule(); syncYoutubeSpeedMenu(); syncYoutubeCaptionsMenu(); }
        if (isPlaying && isAutoplayInitial) { isAutoplayInitial = false; return; }
        showPlayerControls();
    }
    const bindEvents = () => {
        playBtn?.addEventListener("click", togglePlay);
        bigPlayBtn?.addEventListener("click", togglePlay);
        rewindBtn?.addEventListener("click", () => seek(-10));
        forwardBtn?.addEventListener("click", () => seek(10));
        liveBadge?.addEventListener("click", jumpToLive);
        muteBtn?.addEventListener("click", toggleMute);
        fsBtn?.addEventListener("click", toggleFullscreen);
        progress?.addEventListener('pointerdown', onScrubStart);
        document.addEventListener("fullscreenchange", () => {
            if (fsIcon) fsIcon.className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand';
            if (document.fullscreenElement === playerContainer) {
                document.addEventListener('mousemove', showPlayerControls);
            } else {
                document.removeEventListener('mousemove', showPlayerControls);
            }
        });
        playerContainer.addEventListener('mousemove', showPlayerControls);
        playerContainer.addEventListener('touchstart', showPlayerControls, { passive: true });
        playerContainer.addEventListener('mouseleave', hidePlayerControls);
        document.addEventListener("keydown", handleKeydown);
    };
    const detectYoutubeLive = () => { const videoData = ytPlayer?.getVideoData?.(); if (typeof videoData?.isLive === 'boolean') { isYoutubeLive = videoData.isLive; return isYoutubeLive; } if (videoData?.isWindowedLive === true) { isYoutubeLive = true; return isYoutubeLive; } const duration = ytPlayer?.getDuration?.() || 0; if (ytPlayer?.getPlayerState?.() === YT.PlayerState.PLAYING) { if (duration === 0 || (lastObservedDuration > 0 && duration - lastObservedDuration > 0.5)) isYoutubeLive = true; if (duration > 0) lastObservedDuration = duration; } return isYoutubeLive; };
    const hasYoutubeDvr = () => { const duration = ytPlayer?.getDuration?.() || 0; return duration > 0 && ytPlayer?.getVideoData?.()?.allowLiveDvr !== false; };
    const jumpToLive = () => { const duration = ytPlayer?.getDuration?.() || 0; if (duration > 0) ytPlayer?.seekTo?.(duration, true); ytPlayer?.playVideo?.(); };
    const updateMuteIcon = () => { if (muteIcon && typeof ytPlayer?.isMuted === 'function') muteIcon.className = ytPlayer.isMuted() ? 'fas fa-volume-mute' : 'fas fa-volume-up'; };
    const updateUI = () => { updateProgress(); updateMuteIcon(); };
    const updateProgress = () => {
        const live = detectYoutubeLive();
        syncYoutubeSpeedMenu();
        const currentTime = ytPlayer?.getCurrentTime?.() || 0;
        const duration = ytPlayer?.getDuration?.() || 0;
        playerContainer.classList.toggle('is-live', live);
        if (liveBadge) liveBadge.style.display = live ? 'inline-flex' : 'none';
        if (live) {
            const hasDvrWindow = hasYoutubeDvr(), behind = (hasDvrWindow && currentTime > 0) ? Math.max(0, duration - currentTime) : 0, isBehindLive = hasDvrWindow && currentTime > 0 && behind > 35;
            liveBadge?.classList.toggle('is-behind-live', isBehindLive);
            progress?.classList.toggle('is-unseekable', !hasDvrWindow);
            if (${hasProgressBar}) {
                if (durEl) durEl.style.display = 'none';
                if (curEl) curEl.style.display = 'none';
                if (!isScrubbing && progressBar?.style) progressBar.style.width = hasDvrWindow ? \`\${Math.min(100, currentTime / duration * 100)}%\` : '100%';
                if (bufferBar?.style) { if (hasDvrWindow && typeof ytPlayer?.getVideoLoadedFraction === 'function') bufferBar.style.width = \`\${ytPlayer.getVideoLoadedFraction() * 100}%\`; else bufferBar.style.width = hasDvrWindow ? '0%' : '100%'; }
            }
            return;
        }
        progress?.classList.remove('is-unseekable');
        if (${hasProgressBar}) {
            if (curEl) { curEl.style.display = ''; curEl.textContent = formatTime(currentTime); }
            if (durEl) { durEl.style.display = ''; durEl.textContent = formatTime(duration); }
            if (!isScrubbing && progressBar?.style && duration > 0) progressBar.style.width = \`\${currentTime / duration * 100}%\`;
            if (bufferBar?.style && typeof ytPlayer?.getVideoLoadedFraction === 'function') bufferBar.style.width = \`\${ytPlayer.getVideoLoadedFraction() * 100}%\`;
        }
    };
    const hidePlayerControls = () => { if (ytPlayer?.getPlayerState?.() !== YT.PlayerState.PLAYING || menuController.isOpen()) return; playerContainer.classList.add('hide-controls'); };
    const showPlayerControls = () => { clearTimeout(controlsTimeout); playerContainer.classList.remove('hide-controls'); if (ytPlayer?.getPlayerState?.() === YT.PlayerState.PLAYING && !menuController.isOpen()) controlsTimeout = setTimeout(hidePlayerControls, 3000); };
    const togglePlay = () => { const playerState = ytPlayer?.getPlayerState?.(); if (playerState === YT.PlayerState.PLAYING) { ytPlayer.pauseVideo(); } else { ytPlayer?.playVideo?.(); } };
    const seek = (seconds) => { if (isYoutubeLive && !hasYoutubeDvr()) return; const duration = ytPlayer?.getDuration?.() || 0, nextTime = Math.max(0, (ytPlayer.getCurrentTime?.() || 0) + seconds); ytPlayer?.seekTo?.(duration > 0 ? Math.min(duration, nextTime) : nextTime, true); };
    const toggleMute = () => { if (ytPlayer?.isMuted?.()) { ytPlayer.unMute(); } else { ytPlayer?.mute?.(); } setTimeout(updateMuteIcon, 50); };
    const toggleFullscreen = () => { if (document.fullscreenElement) { document.exitFullscreen(); } else if (playerContainer.requestFullscreen) { playerContainer.requestFullscreen(); } };
    const formatTime = (time) => (!isFinite(time) || time < 0) ? "0:00" : \`\${Math.floor(time / 60)}:\${String(Math.floor(time % 60)).padStart(2, "0")}\`;
    function onScrubStart(e) {
        if (e.button !== 0) return; isScrubbing = true; document.body.style.cursor = "ew-resize"; progress.setPointerCapture(e.pointerId); scrub(e);
        const onScrubMove = (e) => { if (isScrubbing) scrub(e); }, onScrubEnd = () => { isScrubbing = false; document.body.style.cursor = ""; progress.releasePointerCapture?.(e.pointerId); document.removeEventListener('pointermove', onScrubMove); document.removeEventListener('pointerup', onScrubEnd); };
        document.addEventListener('pointermove', onScrubMove); document.addEventListener('pointerup', onScrubEnd);
    }
    const scrub = (e) => { if (isYoutubeLive && !hasYoutubeDvr()) return; const rect = progress.getBoundingClientRect(); const duration = ytPlayer?.getDuration?.() || 0; if (rect.width <= 0 || duration <= 0) return; const percent = Math.min(Math.max(0, (e.clientX - rect.left) / rect.width), 1); ytPlayer.seekTo(percent * duration, true); };
    const handleKeydown = (e) => { if (e.target.closest?.('.settings-menu') || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return; switch (e.key.toLowerCase()) { case " ": e.preventDefault(); togglePlay(); break; case "m": toggleMute(); break; case "f": toggleFullscreen(); break; case "arrowright": seek(5); break; case "arrowleft": seek(-5); break; } };
<\/script>`;
    }

    /**
     * ----------------------------------------------------------------
     * QrTool: QR Code 生成與視覺融合工具模組
     * ----------------------------------------------------------------
     */
    const QrTool = {
        DEFAULTS: {
            contentType: 'text',
            mode: 'standard',
            size: 1024,
            ecc: 'H',
            fgColor: '#000000',
            bgColor: '#ffffff',
            transparentBg: false,
            useGradient: false,
            fgColor2: '#0071e3',
            gradientDir: 'dr',
            useEyeColor: false,
            eyeColor: '#0071e3',
            dotScale: 36,
            dotOpacity: 100,
            bgZoom: 100,
            bgOffsetX: 0,
            bgOffsetY: 0,
            bgBrightness: 100,
            bgContrast: 100,
            bgSaturate: 100,
            wifiType: 'WPA',
            wifiHidden: false,
        },
        state: null,
        dom: {},
        ctx: null,
        debounceTimer: null,
        renderVersion: 0,
        pngObjectURL: null,
        svgObjectURL: null,
        currentPngBlob: null,
        logoDataUrl: null,
        logoHasAlpha: false,
        logoObjectURL: null,
        bgObjectURL: null,
        showNotification: null,

        init(showNotificationCallback) {
            this.showNotification = showNotificationCallback;
            this.state = {
                ...this.DEFAULTS,
                text: '',
                wifiSsid: '',
                wifiPass: '',
                telNumber: '',
                emailTo: '',
                emailSubject: '',
                emailBody: '',
                smsNumber: '',
                smsBody: '',
                logoImg: null,
                bgImg: null,
            };
            this.cacheDOM();
            this.bindEvents();
            this.syncContentTypeUI();
            this.syncModeUI();
            this.syncColorExtrasUI();
            this.resetOutput();
        },
        cacheDOM() {
            const ids = [
                'qrTool', 'qrInput', 'qrCanvas', 'qrFgColor', 'qrBgColor', 'qrBgColorField', 'qrTransparentBg', 'qrResetColorsBtn',
                'qrUseGradient', 'qrGradientControls', 'qrFgColor2',
                'qrUseEyeColor', 'qrEyeControls', 'qrEyeColor',
                'qrTypeTextSection', 'qrTypeWifiSection', 'qrTypeTelSection', 'qrTypeEmailSection', 'qrTypeSmsSection',
                'qrWifiSsid', 'qrWifiPass', 'qrWifiHidden',
                'qrTelNumber',
                'qrEmailTo', 'qrEmailSubject', 'qrEmailBody',
                'qrSmsNumber', 'qrSmsBody',
                'qrStandardSection', 'qrVisualSection',
                'qrLogoInput', 'qrLogoName', 'qrLogoResetBtn',
                'qrBgImageInput', 'qrBgImageName', 'qrBgImageResetBtn',
                'qrDotScale', 'qrDotScaleVal', 'qrDotOpacity', 'qrDotOpacityVal',
                'qrBgZoom', 'qrBgZoomVal', 'qrBgOffsetX', 'qrBgOffsetXVal', 'qrBgOffsetY', 'qrBgOffsetYVal',
                'qrBgBrightness', 'qrBgBrightnessVal', 'qrBgContrast', 'qrBgContrastVal',
                'qrBgSaturate', 'qrBgSaturateVal',
                'qrCopyButton', 'qrDownloadPng', 'qrDownloadSvg'
            ];
            this.dom = ids.reduce((acc, id) => {
                acc[id] = document.getElementById(id);
                return acc;
            }, {});
            this.ctx = this.dom.qrCanvas.getContext('2d');
        },
        bindEvents() {
            const fieldBindings = [
                ['qrInput', 'text'],
                ['qrWifiSsid', 'wifiSsid'],
                ['qrWifiPass', 'wifiPass'],
                ['qrTelNumber', 'telNumber'],
                ['qrEmailTo', 'emailTo'],
                ['qrEmailSubject', 'emailSubject'],
                ['qrEmailBody', 'emailBody'],
                ['qrSmsNumber', 'smsNumber'],
                ['qrSmsBody', 'smsBody'],
            ];
            fieldBindings.forEach(([domId, stateKey]) => {
                this.dom[domId].addEventListener('input', e => {
                    this.state[stateKey] = e.target.value;
                    this.debounce(() => this.render());
                });
            });

            this.dom.qrTool.addEventListener('change', e => {
                const { name, value, id, checked } = e.target;
                if (name === 'qrContentType') {
                    this.state.contentType = value;
                    this.syncContentTypeUI();
                    this.render();
                } else if (name === 'qrWifiType') {
                    this.state.wifiType = value;
                    this.syncContentTypeUI();
                    this.render();
                } else if (id === 'qrWifiHidden') {
                    this.state.wifiHidden = checked;
                    this.render();
                } else if (name === 'qrMode') {
                    this.state.mode = value;
                    this.syncModeUI();
                    this.render();
                } else if (name === 'qrSize') {
                    this.state.size = parseInt(value, 10) || 512;
                    this.render();
                } else if (name === 'qrEcc') {
                    this.state.ecc = value;
                    this.render();
                } else if (id === 'qrTransparentBg') {
                    this.state.transparentBg = checked;
                    this.syncColorExtrasUI();
                    this.render();
                } else if (id === 'qrUseGradient') {
                    this.state.useGradient = checked;
                    this.syncColorExtrasUI();
                    this.render();
                } else if (name === 'qrGradientDir') {
                    this.state.gradientDir = value;
                    this.render();
                } else if (id === 'qrUseEyeColor') {
                    this.state.useEyeColor = checked;
                    this.syncColorExtrasUI();
                    this.render();
                }
            });

            const colorHandler = () => {
                this.state.fgColor = this.dom.qrFgColor.value;
                this.state.bgColor = this.dom.qrBgColor.value;
                this.state.fgColor2 = this.dom.qrFgColor2.value;
                this.state.eyeColor = this.dom.qrEyeColor.value;
                this.render();
            };
            this.dom.qrFgColor.addEventListener('input', colorHandler);
            this.dom.qrBgColor.addEventListener('input', colorHandler);
            this.dom.qrFgColor2.addEventListener('input', colorHandler);
            this.dom.qrEyeColor.addEventListener('input', colorHandler);

            this.dom.qrResetColorsBtn.addEventListener('click', () => {
                this.state.fgColor = this.DEFAULTS.fgColor;
                this.state.bgColor = this.DEFAULTS.bgColor;
                this.state.transparentBg = false;
                this.state.useGradient = false;
                this.state.useEyeColor = false;
                this.dom.qrFgColor.value = this.DEFAULTS.fgColor;
                this.dom.qrBgColor.value = this.DEFAULTS.bgColor;
                this.dom.qrTransparentBg.checked = false;
                this.dom.qrUseGradient.checked = false;
                this.dom.qrUseEyeColor.checked = false;
                this.syncColorExtrasUI();
                this.render();
            });

            const sliderBindings = [
                ['qrDotScale', 'dotScale', 'qrDotScaleVal', '%'],
                ['qrDotOpacity', 'dotOpacity', 'qrDotOpacityVal', '%'],
                ['qrBgZoom', 'bgZoom', 'qrBgZoomVal', '%'],
                ['qrBgOffsetX', 'bgOffsetX', 'qrBgOffsetXVal', '%'],
                ['qrBgOffsetY', 'bgOffsetY', 'qrBgOffsetYVal', '%'],
                ['qrBgBrightness', 'bgBrightness', 'qrBgBrightnessVal', '%'],
                ['qrBgContrast', 'bgContrast', 'qrBgContrastVal', '%'],
                ['qrBgSaturate', 'bgSaturate', 'qrBgSaturateVal', '%'],
            ];
            sliderBindings.forEach(([domId, stateKey, valId, suffix]) => {
                this.dom[domId].addEventListener('input', e => {
                    const num = parseInt(e.target.value, 10);
                    this.state[stateKey] = num;
                    this.dom[valId].textContent = `${num}${suffix}`;
                    this.render();
                });
            });

            this.dom.qrLogoInput.addEventListener('change', e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) this.loadImageAsset(file, 'logo');
            });
            this.dom.qrLogoResetBtn.addEventListener('click', () => this.clearImageAsset('logo'));

            this.dom.qrBgImageInput.addEventListener('change', e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) this.loadImageAsset(file, 'bg');
            });
            this.dom.qrBgImageResetBtn.addEventListener('click', () => this.clearImageAsset('bg'));

            this.dom.qrCopyButton.addEventListener('click', () => this.copyPngToClipboard());
            window.addEventListener('beforeunload', () => this.revokeAllURLs());
        },
        handlePagePaste(event) {
            const pastedText = event.clipboardData?.getData('text/plain');
            if (pastedText && !(event.clipboardData?.files?.length > 0)) {
                event.preventDefault();
                const trimmed = pastedText.trim();
                if (this.state.contentType === 'tel') {
                    this.state.telNumber = trimmed;
                    this.dom.qrTelNumber.value = trimmed;
                } else if (this.state.contentType === 'email' && trimmed.includes('@') && !trimmed.includes(' ')) {
                    this.state.emailTo = trimmed;
                    this.dom.qrEmailTo.value = trimmed;
                } else {
                    if (this.state.contentType !== 'text') {
                        this.state.contentType = 'text';
                        const textRadio = document.getElementById('qrType-text');
                        if (textRadio) textRadio.checked = true;
                        this.syncContentTypeUI();
                    }
                    this.state.text = pastedText;
                    this.dom.qrInput.value = pastedText;
                }
                this.render();
            }
        },
        syncContentTypeUI() {
            const panels = {
                text: this.dom.qrTypeTextSection,
                wifi: this.dom.qrTypeWifiSection,
                tel: this.dom.qrTypeTelSection,
                email: this.dom.qrTypeEmailSection,
                sms: this.dom.qrTypeSmsSection,
            };
            Object.entries(panels).forEach(([key, el]) => {
                if (el) el.classList.toggle('hidden', this.state.contentType !== key);
            });
            const noPass = this.state.wifiType === 'nopass';
            if (this.dom.qrWifiPass) {
                this.dom.qrWifiPass.disabled = noPass;
                this.dom.qrWifiPass.placeholder = noPass ? '無密碼模式不需輸入' : '輸入 Wi-Fi 密碼';
            }
        },
        escapeWifiField(val) {
            return String(val).replace(/([\\;,:"])/g, '\\$1');
        },
        getPayloadText() {
            switch (this.state.contentType) {
                case 'wifi': {
                    const ssid = this.state.wifiSsid.trim();
                    if (!ssid) return '';
                    const type = this.state.wifiType || 'WPA';
                    const passPart = type === 'nopass' ? '' : `P:${this.escapeWifiField(this.state.wifiPass)};`;
                    const hiddenPart = this.state.wifiHidden ? 'H:true;' : '';
                    return `WIFI:T:${type};S:${this.escapeWifiField(ssid)};${passPart}${hiddenPart};`;
                }
                case 'tel': {
                    const phone = this.state.telNumber.trim().replace(/\s+/g, '');
                    return phone ? `tel:${phone}` : '';
                }
                case 'email': {
                    const to = this.state.emailTo.trim();
                    if (!to) return '';
                    const params = [];
                    const subject = this.state.emailSubject.trim();
                    const body = this.state.emailBody.trim();
                    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
                    if (body) params.push(`body=${encodeURIComponent(body)}`);
                    return params.length ? `mailto:${to}?${params.join('&')}` : `mailto:${to}`;
                }
                case 'sms': {
                    const phone = this.state.smsNumber.trim().replace(/\s+/g, '');
                    if (!phone) return '';
                    const body = this.state.smsBody.trim();
                    return body ? `SMSTO:${phone}:${body}` : `SMSTO:${phone}`;
                }
                default:
                    return this.state.text.trim();
            }
        },
        syncModeUI() {
            const isVisual = this.state.mode === 'visual';
            this.dom.qrStandardSection.classList.toggle('hidden', isVisual);
            this.dom.qrVisualSection.classList.toggle('hidden', !isVisual);
        },
        syncColorExtrasUI() {
            if (this.dom.qrBgColor) {
                this.dom.qrBgColor.disabled = this.state.transparentBg;
            }
            if (this.dom.qrBgColorField) {
                this.dom.qrBgColorField.classList.toggle('is-disabled', this.state.transparentBg);
            }
            if (this.dom.qrGradientControls) {
                this.dom.qrGradientControls.classList.toggle('hidden', !this.state.useGradient);
            }
            if (this.dom.qrEyeControls) {
                this.dom.qrEyeControls.classList.toggle('hidden', !this.state.useEyeColor);
            }
        },
        ensureHighEcc(message) {
            if (this.state.ecc === 'H') return;
            this.state.ecc = 'H';
            const radioH = document.getElementById('qrEcc-H');
            if (radioH) radioH.checked = true;
            if (message && this.showNotification) this.showNotification(message);
        },
        async loadImageAsset(file, kind) {
            if (file.type && !file.type.startsWith('image/')) {
                this.showNotification('請選擇有效的圖片檔案！', 4000);
                return;
            }
            const objectURL = URL.createObjectURL(file);
            const img = new Image();
            try {
                img.src = objectURL;
                await img.decode();
                if (!img.naturalWidth || !img.naturalHeight) throw new Error('Invalid image size');

                if (kind === 'logo') {
                    if (this.logoObjectURL) URL.revokeObjectURL(this.logoObjectURL);
                    this.logoObjectURL = objectURL;
                    this.state.logoImg = img;
                    const logoInfo = this.inspectLogoImage(img, 256);
                    this.logoDataUrl = logoInfo.dataUrl;
                    this.logoHasAlpha = logoInfo.hasAlpha;
                    this.dom.qrLogoName.textContent = file.name;
                    this.dom.qrLogoResetBtn.style.display = 'inline-flex';
                    this.ensureHighEcc('已上傳 Logo，並自動調整為高容錯率 (H)。');
                } else {
                    if (this.bgObjectURL) URL.revokeObjectURL(this.bgObjectURL);
                    this.bgObjectURL = objectURL;
                    this.state.bgImg = img;
                    this.dom.qrBgImageName.textContent = file.name;
                    this.dom.qrBgImageResetBtn.style.display = 'inline-flex';
                }
                this.render();
            } catch (err) {
                URL.revokeObjectURL(objectURL);
                console.error('QR 圖片載入失敗:', err);
                this.showNotification('無法讀取該圖片檔案，請確認格式是否正確。', 4000);
            }
        },
        clearImageAsset(kind) {
            if (kind === 'logo') {
                if (this.logoObjectURL) URL.revokeObjectURL(this.logoObjectURL);
                this.logoObjectURL = null;
                this.state.logoImg = null;
                this.logoDataUrl = null;
                this.logoHasAlpha = false;
                this.dom.qrLogoName.textContent = '未選擇圖片';
                this.dom.qrLogoResetBtn.style.display = 'none';
            } else {
                if (this.bgObjectURL) URL.revokeObjectURL(this.bgObjectURL);
                this.bgObjectURL = null;
                this.state.bgImg = null;
                this.dom.qrBgImageName.textContent = '未選擇底圖';
                this.dom.qrBgImageResetBtn.style.display = 'none';
            }
            this.render();
        },
        inspectLogoImage(img, maxDim) {
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const pixels = ctx.getImageData(0, 0, w, h).data;
            let hasAlpha = false;
            for (let i = 3; i < pixels.length; i += 4) {
                if (pixels[i] < 250) {
                    hasAlpha = true;
                    break;
                }
            }
            return { dataUrl: c.toDataURL('image/png'), hasAlpha };
        },
        getLogoLayout(size) {
            const maxLogo = size * 0.21;
            const nw = this.state.logoImg?.naturalWidth;
            const nh = this.state.logoImg?.naturalHeight;
            const ratio = (nw && nh) ? nw / nh : 1;
            const drawW = ratio >= 1 ? maxLogo : maxLogo * ratio;
            const drawH = ratio >= 1 ? maxLogo / ratio : maxLogo;
            return {
                drawX: (size - drawW) / 2,
                drawY: (size - drawH) / 2,
                drawW,
                drawH,
                radius: this.logoHasAlpha ? 0 : this.calcRoundedRadius(drawW, drawH),
            };
        },
        revokeDownloadURLs() {
            if (this.pngObjectURL) { URL.revokeObjectURL(this.pngObjectURL); this.pngObjectURL = null; }
            if (this.svgObjectURL) { URL.revokeObjectURL(this.svgObjectURL); this.svgObjectURL = null; }
        },
        revokeAllURLs() {
            this.revokeDownloadURLs();
            if (this.logoObjectURL) { URL.revokeObjectURL(this.logoObjectURL); this.logoObjectURL = null; }
            if (this.bgObjectURL) { URL.revokeObjectURL(this.bgObjectURL); this.bgObjectURL = null; }
        },
        resetOutput() {
            this.renderVersion++;
            this.revokeDownloadURLs();
            this.currentPngBlob = null;
            this.dom.qrTool.classList.remove('has-result');
            this.dom.qrDownloadPng.href = '#';
            this.dom.qrDownloadSvg.href = '#';
            this.ctx.clearRect(0, 0, this.dom.qrCanvas.width, this.dom.qrCanvas.height);
            this.dom.qrCanvas.width = 0;
            this.dom.qrCanvas.height = 0;
        },
        createQrMatrix(text, ecc, minVersion = 0) {
            if (typeof window.qrcode !== 'function') {
                throw new Error('QR_LIB_UNAVAILABLE');
            }
            if (window.qrcode.stringToBytesFuncs?.['UTF-8']) {
                window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
            }
            if (minVersion > 0) {
                try {
                    const minQr = window.qrcode(minVersion, ecc);
                    minQr.addData(text);
                    minQr.make();
                    return minQr;
                } catch (_) {
                    // Content exceeds minVersion capacity; fall back to auto sizing.
                }
            }
            const qr = window.qrcode(0, ecc);
            qr.addData(text);
            qr.make();
            return qr;
        },
        isFinderBox(r, c, count) {
            return (r < 7 && c < 7) || (r < 7 && c >= count - 7) || (r >= count - 7 && c < 7);
        },
        isFinderZone(r, c, count) {
            return (r < 8 && c < 8) || (r < 8 && c >= count - 8) || (r >= count - 8 && c < 8);
        },
        getAlignmentCenters(count) {
            const version = Math.round((count - 17) / 4);
            if (version < 2) return [];
            const numPos = Math.floor(version / 7) + 2;
            const coords = [6];
            if (numPos > 1) {
                const last = count - 7;
                const step = version === 32 ? 26 : Math.ceil((last - 6) / (numPos - 1) / 2) * 2;
                for (let i = 1; i < numPos; i++) {
                    coords.push(last - (numPos - 1 - i) * step);
                }
            }
            const centers = [];
            for (const cr of coords) {
                for (const cc of coords) {
                    if (!this.isFinderZone(cr, cc, count)) centers.push([cr, cc]);
                }
            }
            return centers;
        },
        isAlignmentModule(r, c, count) {
            return this.getAlignmentCenters(count).some(([cr, cc]) => (
                Math.abs(r - cr) <= 2 && Math.abs(c - cc) <= 2
            ));
        },
        isVisualStruct(r, c, count) {
            return this.isFinderZone(r, c, count) || this.isAlignmentModule(r, c, count);
        },
        isVisualDotInsideContour(r, c, count, dotScale) {
            const mx = c + 0.5;
            const my = r + 0.5;
            const maxR = 1.5 - dotScale / 2;
            const rc = 1.5;
            const bay = 8;
            const corners = [
                [bay + rc, rc, -1, -1],
                [count - bay - rc, rc, 1, -1],
                [count - rc, bay + rc, 1, -1],
                [count - rc, count - rc, 1, 1],
                [bay + rc, count - rc, -1, 1],
                [rc, count - bay - rc, -1, 1],
                [rc, bay + rc, -1, -1],
            ];
            for (const [cx, cy, sx, sy] of corners) {
                if ((mx - cx) * sx > 0 && (my - cy) * sy > 0 && Math.hypot(mx - cx, my - cy) > maxR) {
                    return false;
                }
            }
            return true;
        },
        traceVisualBgPath(ctx, boxX, boxY, boxSize, modSize) {
            ctx.beginPath();
            const bay = modSize * 8;
            const rc = modSize * 1.5;
            const rb = modSize * 2.65;
            const x0 = boxX;
            const y0 = boxY;
            const x1 = boxX + bay;
            const y1 = boxY + bay;
            const x2 = boxX + boxSize - bay;
            const y2 = boxY + boxSize - bay;
            const x3 = boxX + boxSize;
            const y3 = boxY + boxSize;

            ctx.moveTo((x1 + x2) / 2, y0);
            ctx.arcTo(x2, y0, x2, y1, rc);
            ctx.arcTo(x2, y1, x3, y1, rb);
            ctx.arcTo(x3, y1, x3, y3, rc);
            ctx.arcTo(x3, y3, x1, y3, rc);
            ctx.arcTo(x1, y3, x1, y2, rc);
            ctx.arcTo(x1, y2, x0, y2, rb);
            ctx.arcTo(x0, y2, x0, y1, rc);
            ctx.arcTo(x0, y1, x1, y1, rc);
            ctx.arcTo(x1, y1, x1, y0, rb);
            ctx.arcTo(x1, y0, x2, y0, rc);
            ctx.closePath();
        },
        buildVisualBgSvgPath(boxX, boxY, boxSize, modSize, fmt) {
            const bay = modSize * 8;
            const rc = modSize * 1.5;
            const rb = modSize * 2.65;
            const x0 = boxX;
            const y0 = boxY;
            const x1 = boxX + bay;
            const y1 = boxY + bay;
            const x2 = boxX + boxSize - bay;
            const y2 = boxY + boxSize - bay;
            const x3 = boxX + boxSize;
            const y3 = boxY + boxSize;
            return [
                `M${fmt(x1 + rc)},${fmt(y0)}`,
                `H${fmt(x2 - rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x2)},${fmt(y0 + rc)}`,
                `V${fmt(y1 - rb)}A${fmt(rb)},${fmt(rb)} 0 0 0 ${fmt(x2 + rb)},${fmt(y1)}`,
                `H${fmt(x3 - rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x3)},${fmt(y1 + rc)}`,
                `V${fmt(y3 - rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x3 - rc)},${fmt(y3)}`,
                `H${fmt(x1 + rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x1)},${fmt(y3 - rc)}`,
                `V${fmt(y2 + rb)}A${fmt(rb)},${fmt(rb)} 0 0 0 ${fmt(x1 - rb)},${fmt(y2)}`,
                `H${fmt(x0 + rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x0)},${fmt(y2 - rc)}`,
                `V${fmt(y1 + rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x0 + rc)},${fmt(y1)}`,
                `H${fmt(x1 - rb)}A${fmt(rb)},${fmt(rb)} 0 0 0 ${fmt(x1)},${fmt(y1 - rb)}`,
                `V${fmt(y0 + rc)}A${fmt(rc)},${fmt(rc)} 0 0 1 ${fmt(x1 + rc)},${fmt(y0)}Z`,
            ].join('');
        },
        drawImageCover(ctx, img, boxX, boxY, boxSize, { zoom, offsetX, offsetY, brightness, contrast, saturate, modSize }) {
            const imgAspect = img.naturalWidth / img.naturalHeight;
            let baseW = boxSize;
            let baseH = boxSize;
            if (imgAspect > 1) baseW = boxSize * imgAspect;
            else baseH = boxSize / imgAspect;
            const scale = zoom / 100;
            const drawW = baseW * scale;
            const drawH = baseH * scale;
            const dx = boxX + (boxSize - drawW) / 2 + (offsetX / 100) * boxSize;
            const dy = boxY + (boxSize - drawH) / 2 + (offsetY / 100) * boxSize;

            ctx.save();
            this.traceVisualBgPath(ctx, boxX, boxY, boxSize, modSize);
            ctx.clip();
            if ('filter' in ctx) {
                ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
            }
            ctx.drawImage(img, dx, dy, drawW, drawH);
            ctx.restore();
        },
        getFinderSpecs(count, marginPx, modSize) {
            const origins = [
                [0, 0],
                [count - 7, 0],
                [0, count - 7],
            ];
            return origins.map(([col, row]) => {
                const x = marginPx + col * modSize;
                const y = marginPx + row * modSize;
                return {
                    outer: { x, y, w: modSize * 7, h: modSize * 7, r: modSize * 1.65 },
                    hole: { x: x + modSize, y: y + modSize, w: modSize * 5, h: modSize * 5, r: modSize * 0.65 },
                    inner: { x: x + modSize * 2, y: y + modSize * 2, w: modSize * 3, h: modSize * 3, r: modSize * 0.65 },
                };
            });
        },
        getAlignmentSpecs(count, marginPx, modSize) {
            return this.getAlignmentCenters(count).map(([cr, cc]) => {
                const x = marginPx + (cc - 2) * modSize;
                const y = marginPx + (cr - 2) * modSize;
                return {
                    outer: { x, y, w: modSize * 5, h: modSize * 5, r: modSize * 1.5 },
                    hole: { x: x + modSize, y: y + modSize, w: modSize * 3, h: modSize * 3, r: modSize * 0.5 },
                    inner: { x: x + modSize * 2, y: y + modSize * 2, w: modSize, h: modSize, r: modSize * 0.45 },
                };
            });
        },
        getGradientCoords(size) {
            switch (this.state.gradientDir) {
                case 'ul': return { x0: size, y0: size, x1: 0, y1: 0 };
                case 'dl': return { x0: size, y0: 0, x1: 0, y1: size };
                case 'ur': return { x0: 0, y0: size, x1: size, y1: 0 };
                default: return { x0: 0, y0: 0, x1: size, y1: size };
            }
        },
        getCanvasFgFill(ctx, size) {
            if (!this.state.useGradient) return this.state.fgColor;
            const { x0, y0, x1, y1 } = this.getGradientCoords(size);
            const grad = ctx.createLinearGradient(x0, y0, x1, y1);
            grad.addColorStop(0, this.state.fgColor);
            grad.addColorStop(1, this.state.fgColor2);
            return grad;
        },
        drawLayeredRingsCanvas(ctx, specs, fg, bg, eyeFill = fg) {
            for (const { outer, hole, inner } of specs) {
                ctx.fillStyle = fg;
                ctx.beginPath();
                ctx.roundRect(outer.x, outer.y, outer.w, outer.h, outer.r);
                if (!bg) {
                    ctx.roundRect(hole.x, hole.y, hole.w, hole.h, hole.r);
                    ctx.fill('evenodd');
                } else {
                    ctx.fill();
                    ctx.fillStyle = bg;
                    ctx.beginPath();
                    ctx.roundRect(hole.x, hole.y, hole.w, hole.h, hole.r);
                    ctx.fill();
                }

                ctx.fillStyle = eyeFill;
                ctx.beginPath();
                ctx.roundRect(inner.x, inner.y, inner.w, inner.h, inner.r);
                ctx.fill();
            }
        },
        appendLayeredRingsSvg(specs, fg, bg, fmt, eyeFill = fg) {
            let out = '';
            for (const { outer, hole, inner } of specs) {
                const outerPath = this.svgRoundedRectPath(outer.x, outer.y, outer.w, outer.h, outer.r, fmt);
                const holePath = this.svgRoundedRectPath(hole.x, hole.y, hole.w, hole.h, hole.r, fmt);
                if (!bg) {
                    out += `<path d="${outerPath}${holePath}" fill="${fg}" fill-rule="evenodd"/>`;
                } else {
                    out += `<path d="${outerPath}" fill="${fg}"/>`;
                    out += `<path d="${holePath}" fill="${bg}"/>`;
                }
                out += `<path d="${this.svgRoundedRectPath(inner.x, inner.y, inner.w, inner.h, inner.r, fmt)}" fill="${eyeFill}"/>`;
            }
            return out;
        },
        collectLiquidModules(qr, count, marginPx, modSize, seamEps) {
            const isDataDark = (r, c) => (
                r >= 0 && r < count && c >= 0 && c < count &&
                !this.isFinderBox(r, c, count) && qr.isDark(r, c)
            );
            const cells = [];
            const bridges = [];
            const fillets = [];
            const cornerRadius = modSize * 0.5;
            const filletRadius = modSize * 0.48;

            for (let r = 0; r < count; r++) {
                for (let c = 0; c < count; c++) {
                    if (this.isFinderBox(r, c, count)) continue;
                    const x = marginPx + c * modSize;
                    const y = marginPx + r * modSize;
                    const top = isDataDark(r - 1, c);
                    const right = isDataDark(r, c + 1);
                    const bottom = isDataDark(r + 1, c);
                    const left = isDataDark(r, c - 1);

                    if (qr.isDark(r, c)) {
                        cells.push({
                            x,
                            y,
                            w: modSize,
                            h: modSize,
                            radii: [
                                (!top && !left) ? cornerRadius : 0,
                                (!top && !right) ? cornerRadius : 0,
                                (!bottom && !right) ? cornerRadius : 0,
                                (!bottom && !left) ? cornerRadius : 0,
                            ],
                        });
                        if (right) bridges.push({ x: x + modSize - seamEps, y, w: seamEps * 2, h: modSize });
                        if (bottom) bridges.push({ x, y: y + modSize - seamEps, w: modSize, h: seamEps * 2 });
                    } else if (!(top && right && bottom && left)) {
                        if (top && left && isDataDark(r - 1, c - 1)) fillets.push({ corner: 'tl', x, y, size: modSize, r: filletRadius });
                        if (top && right && isDataDark(r - 1, c + 1)) fillets.push({ corner: 'tr', x, y, size: modSize, r: filletRadius });
                        if (bottom && right && isDataDark(r + 1, c + 1)) fillets.push({ corner: 'br', x, y, size: modSize, r: filletRadius });
                        if (bottom && left && isDataDark(r + 1, c - 1)) fillets.push({ corner: 'bl', x, y, size: modSize, r: filletRadius });
                    }
                }
            }
            return { cells, bridges, fillets };
        },
        fillLiquidBatchCanvas(ctx, { cells, bridges, fillets }, color, seamEps) {
            if (!cells.length) return;
            ctx.fillStyle = color;
            ctx.beginPath();
            for (const cell of cells) {
                ctx.roundRect(cell.x, cell.y, cell.w, cell.h, cell.radii);
            }
            for (const bridge of bridges) {
                ctx.rect(bridge.x, bridge.y, bridge.w, bridge.h);
            }
            for (const fillet of fillets) {
                this.appendConcaveFilletSubpath(ctx, fillet, seamEps);
            }
            ctx.fill('nonzero');
        },
        liquidBatchToSvgPath({ cells, bridges, fillets }, seamEps, fmt) {
            const parts = [];
            for (const cell of cells) {
                parts.push(this.svgRoundedRectPath(cell.x, cell.y, cell.w, cell.h, cell.radii, fmt));
            }
            for (const bridge of bridges) {
                parts.push(this.svgRoundedRectPath(bridge.x, bridge.y, bridge.w, bridge.h, 0, fmt));
            }
            for (const fillet of fillets) {
                parts.push(this.svgConcaveFilletPath(fillet, seamEps, fmt));
            }
            return parts.join('');
        },
        appendConcaveFilletSubpath(ctx, { corner, x, y, size, r }, seamEps) {
            if (corner === 'tl') {
                ctx.moveTo(x - seamEps, y - seamEps);
                ctx.lineTo(x + r, y - seamEps);
                ctx.lineTo(x + r, y);
                ctx.arc(x + r, y + r, r, -Math.PI / 2, Math.PI, true);
                ctx.lineTo(x - seamEps, y + r);
            } else if (corner === 'tr') {
                ctx.moveTo(x + size + seamEps, y - seamEps);
                ctx.lineTo(x + size + seamEps, y + r);
                ctx.lineTo(x + size, y + r);
                ctx.arc(x + size - r, y + r, r, 0, -Math.PI / 2, true);
                ctx.lineTo(x + size - r, y - seamEps);
            } else if (corner === 'br') {
                ctx.moveTo(x + size + seamEps, y + size + seamEps);
                ctx.lineTo(x + size - r, y + size + seamEps);
                ctx.lineTo(x + size - r, y + size);
                ctx.arc(x + size - r, y + size - r, r, Math.PI / 2, 0, true);
                ctx.lineTo(x + size + seamEps, y + size - r);
            } else {
                ctx.moveTo(x - seamEps, y + size + seamEps);
                ctx.lineTo(x - seamEps, y + size - r);
                ctx.lineTo(x, y + size - r);
                ctx.arc(x + r, y + size - r, r, Math.PI, Math.PI / 2, true);
                ctx.lineTo(x + r, y + size + seamEps);
            }
            ctx.closePath();
        },
        svgRoundedRectPath(x, y, w, h, radii, fmt) {
            const [r0, r1, r2, r3] = (Array.isArray(radii) ? radii : [radii, radii, radii, radii])
                .map(v => Math.max(0, Math.min(v, w / 2, h / 2)));
            const parts = [`M${fmt(x + r0)},${fmt(y)}`];
            if (w - r0 - r1 > 1e-4) parts.push(`H${fmt(x + w - r1)}`);
            if (r1 > 1e-4) parts.push(`A${fmt(r1)},${fmt(r1)} 0 0 1 ${fmt(x + w)},${fmt(y + r1)}`);
            if (h - r1 - r2 > 1e-4) parts.push(`V${fmt(y + h - r2)}`);
            if (r2 > 1e-4) parts.push(`A${fmt(r2)},${fmt(r2)} 0 0 1 ${fmt(x + w - r2)},${fmt(y + h)}`);
            if (w - r2 - r3 > 1e-4) parts.push(`H${fmt(x + r3)}`);
            if (r3 > 1e-4) parts.push(`A${fmt(r3)},${fmt(r3)} 0 0 1 ${fmt(x)},${fmt(y + h - r3)}`);
            if (h - r0 - r3 > 1e-4) parts.push(`V${fmt(y + r0)}`);
            if (r0 > 1e-4) parts.push(`A${fmt(r0)},${fmt(r0)} 0 0 1 ${fmt(x + r0)},${fmt(y)}`);
            parts.push('Z');
            return parts.join('');
        },
        svgConcaveFilletPath({ corner, x, y, size, r }, seamEps, fmt) {
            if (corner === 'tl') {
                return `M${fmt(x - seamEps)},${fmt(y - seamEps)}L${fmt(x + r)},${fmt(y - seamEps)}V${fmt(y)}A${fmt(r)},${fmt(r)} 0 0 0 ${fmt(x)},${fmt(y + r)}H${fmt(x - seamEps)}Z`;
            }
            if (corner === 'tr') {
                return `M${fmt(x + size + seamEps)},${fmt(y - seamEps)}L${fmt(x + size + seamEps)},${fmt(y + r)}H${fmt(x + size)}A${fmt(r)},${fmt(r)} 0 0 0 ${fmt(x + size - r)},${fmt(y)}V${fmt(y - seamEps)}Z`;
            }
            if (corner === 'br') {
                return `M${fmt(x + size + seamEps)},${fmt(y + size + seamEps)}L${fmt(x + size - r)},${fmt(y + size + seamEps)}V${fmt(y + size)}A${fmt(r)},${fmt(r)} 0 0 0 ${fmt(x + size)},${fmt(y + size - r)}H${fmt(x + size + seamEps)}Z`;
            }
            return `M${fmt(x - seamEps)},${fmt(y + size + seamEps)}L${fmt(x - seamEps)},${fmt(y + size - r)}H${fmt(x)}A${fmt(r)},${fmt(r)} 0 0 0 ${fmt(x + r)},${fmt(y + size)}V${fmt(y + size + seamEps)}Z`;
        },
        drawCircleDot(ctx, x, y, modSize, dotRatio) {
            ctx.beginPath();
            ctx.arc(x + modSize / 2, y + modSize / 2, (modSize * dotRatio) / 2, 0, Math.PI * 2);
            ctx.fill();
        },
        async render() {
            const text = this.getPayloadText();
            if (!text) {
                this.resetOutput();
                return;
            }

            const isVisual = this.state.mode === 'visual' && Boolean(this.state.bgImg);
            const minVersion = isVisual ? 4 : 3;
            let qr;
            try {
                qr = this.createQrMatrix(text, this.state.ecc, minVersion);
            } catch (err) {
                this.resetOutput();
                if (err.message === 'QR_LIB_UNAVAILABLE') {
                    this.showNotification('QR Code 編碼庫尚未載入，請確認網路連線。', 4000);
                } else {
                    this.showNotification('內容過長，超過目前容錯率下的 QR Code 最大容量。', 4000);
                }
                return;
            }

            const version = ++this.renderVersion;
            const size = this.state.size;
            const count = qr.getModuleCount();
            const marginModules = isVisual ? 2 : 4;
            const totalModules = count + marginModules * 2;
            const modSize = size / totalModules;
            const marginPx = modSize * marginModules;

            const canvas = this.dom.qrCanvas;
            canvas.width = size;
            canvas.height = size;
            const ctx = this.ctx;
            ctx.clearRect(0, 0, size, size);
            ctx.save();

            const outerRadius = this.calcRoundedRadius(size, size);
            ctx.beginPath();
            ctx.roundRect(0, 0, size, size, outerRadius);
            ctx.closePath();
            ctx.clip();

            const isTransparentBg = this.state.transparentBg;
            const ringBg = isTransparentBg ? null : this.state.bgColor;
            if (!isTransparentBg) {
                ctx.fillStyle = this.state.bgColor;
                ctx.fillRect(0, 0, size, size);
            }

            let visualBgDataUrl = null;
            if (isVisual) {
                const qrAreaSize = count * modSize;
                const visualOpts = {
                    zoom: this.state.bgZoom,
                    offsetX: this.state.bgOffsetX,
                    offsetY: this.state.bgOffsetY,
                    brightness: this.state.bgBrightness,
                    contrast: this.state.bgContrast,
                    saturate: this.state.bgSaturate,
                    modSize,
                };
                this.drawImageCover(ctx, this.state.bgImg, marginPx, marginPx, qrAreaSize, visualOpts);

                const bgTmp = document.createElement('canvas');
                bgTmp.width = size;
                bgTmp.height = size;
                const bCtx = bgTmp.getContext('2d');
                if (!isTransparentBg) {
                    bCtx.fillStyle = this.state.bgColor;
                    bCtx.fillRect(0, 0, size, size);
                }
                this.drawImageCover(bCtx, this.state.bgImg, marginPx, marginPx, qrAreaSize, visualOpts);
                visualBgDataUrl = bgTmp.toDataURL('image/png');
            }

            const fgFill = this.getCanvasFgFill(ctx, size);
            const eyeFill = this.state.useEyeColor ? this.state.eyeColor : fgFill;

            if (isVisual) {
                const darkAlpha = this.state.dotOpacity / 100;
                const dotScale = this.state.dotScale / 100;

                ctx.save();
                this.traceVisualBgPath(ctx, marginPx, marginPx, count * modSize, modSize);
                ctx.clip();
                for (let r = 0; r < count; r++) {
                    for (let c = 0; c < count; c++) {
                        if (this.isVisualStruct(r, c, count) || !this.isVisualDotInsideContour(r, c, count, dotScale)) continue;
                        const isDark = qr.isDark(r, c);
                        if (!isDark && isTransparentBg) continue;
                        const x = marginPx + c * modSize;
                        const y = marginPx + r * modSize;
                        ctx.globalAlpha = darkAlpha;
                        ctx.fillStyle = isDark ? fgFill : this.state.bgColor;
                        this.drawCircleDot(ctx, x, y, modSize, dotScale);
                    }
                }
                ctx.restore();

                ctx.globalAlpha = 1;
                this.drawLayeredRingsCanvas(ctx, this.getFinderSpecs(count, marginPx, modSize), fgFill, ringBg, eyeFill);
                this.drawLayeredRingsCanvas(ctx, this.getAlignmentSpecs(count, marginPx, modSize), fgFill, ringBg, fgFill);
            } else {
                const seamEps = Math.min(2, modSize * 0.15);
                ctx.globalAlpha = 1;
                this.drawLayeredRingsCanvas(ctx, this.getFinderSpecs(count, marginPx, modSize), fgFill, ringBg, eyeFill);
                this.fillLiquidBatchCanvas(ctx, this.collectLiquidModules(qr, count, marginPx, modSize, seamEps), fgFill, seamEps);
            }

            ctx.globalAlpha = 1;
            if (!isVisual && this.state.logoImg) {
                const { drawX, drawY, drawW, drawH, radius } = this.getLogoLayout(size);
                if (radius > 0) {
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(drawX, drawY, drawW, drawH, radius);
                    ctx.closePath();
                    ctx.clip();
                    ctx.drawImage(this.state.logoImg, drawX, drawY, drawW, drawH);
                    ctx.restore();
                } else {
                    ctx.drawImage(this.state.logoImg, drawX, drawY, drawW, drawH);
                }
            }

            ctx.restore();

            const svgString = this.buildSvgString(qr, { size, count, marginPx, modSize, isVisual, visualBgDataUrl });
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            if (version !== this.renderVersion) return;

            this.revokeDownloadURLs();
            if (blob) {
                this.currentPngBlob = blob;
                this.pngObjectURL = URL.createObjectURL(blob);
                this.dom.qrDownloadPng.href = this.pngObjectURL;
            }
            const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
            this.svgObjectURL = URL.createObjectURL(svgBlob);
            this.dom.qrDownloadSvg.href = this.svgObjectURL;
            this.dom.qrTool.classList.add('has-result');
        },
        calcRoundedRadius(w, h) {
            const minSide = Math.min(w, h);
            return Math.min(minSide / 2, Math.sqrt(minSide) * 2.5);
        },

        buildSvgString(qr, { size, count, marginPx, modSize, isVisual, visualBgDataUrl }) {
            const fgColor1 = escapeHTML(this.state.fgColor);
            const fgColor2 = escapeHTML(this.state.fgColor2);
            const fgFill = this.state.useGradient ? 'url(#qrFgGrad)' : fgColor1;
            const eyeFill = this.state.useEyeColor ? escapeHTML(this.state.eyeColor) : fgFill;
            const isTransparentBg = this.state.transparentBg;
            const bg = isTransparentBg ? null : escapeHTML(this.state.bgColor);
            const outerRadius = this.calcRoundedRadius(size, size).toFixed(2);
            const fmt = n => n.toFixed(2);

            const appendCirclePath = (arr, x, y, ratio) => {
                const dSize = modSize * ratio;
                const r = dSize / 2;
                const mx = x + modSize / 2;
                const my = y + modSize / 2;
                arr.push(`M${fmt(mx - r)},${fmt(my)}a${fmt(r)},${fmt(r)} 0 1,0 ${fmt(dSize)},0a${fmt(r)},${fmt(r)} 0 1,0 -${fmt(dSize)},0`);
            };

            const darkPaths = [];
            const visualLightPaths = [];

            if (isVisual) {
                const dotScale = this.state.dotScale / 100;

                for (let r = 0; r < count; r++) {
                    for (let c = 0; c < count; c++) {
                        if (this.isVisualStruct(r, c, count) || !this.isVisualDotInsideContour(r, c, count, dotScale)) continue;
                        const isDark = qr.isDark(r, c);
                        if (!isDark && isTransparentBg) continue;
                        const x = marginPx + c * modSize;
                        const y = marginPx + r * modSize;
                        appendCirclePath(isDark ? darkPaths : visualLightPaths, x, y, dotScale);
                    }
                }
            } else {
                const seamEps = Math.min(1, modSize * 0.1);
                darkPaths.push(this.liquidBatchToSvgPath(this.collectLiquidModules(qr, count, marginPx, modSize, seamEps), seamEps, fmt));
            }

            let visualClipDef = '';
            let visualDotsMarkup = '';
            if (isVisual) {
                visualClipDef = `<clipPath id="qrVisualAreaClip"><path d="${this.buildVisualBgSvgPath(marginPx, marginPx, count * modSize, modSize, fmt)}"/></clipPath>`;
                const dotOpacity = (this.state.dotOpacity / 100).toFixed(2);
                let dotLayers = '';
                if (bg && visualLightPaths.length) {
                    dotLayers += `<path d="${visualLightPaths.join('')}" fill="${bg}" fill-opacity="${dotOpacity}"/>`;
                }
                if (darkPaths.length) {
                    dotLayers += `<path d="${darkPaths.join('')}" fill="${fgFill}" fill-opacity="${dotOpacity}"/>`;
                }
                if (dotLayers) {
                    visualDotsMarkup = `<g clip-path="url(#qrVisualAreaClip)">${dotLayers}</g>`;
                }
            }

            let inner = bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : '';
            if (isVisual && visualBgDataUrl) {
                inner += `<image href="${escapeHTML(visualBgDataUrl)}" width="${size}" height="${size}"/>`;
            }
            if (!isVisual) {
                inner += this.appendLayeredRingsSvg(this.getFinderSpecs(count, marginPx, modSize), fgFill, bg, fmt, eyeFill);
                if (darkPaths.length) {
                    inner += `<path d="${darkPaths.join('')}" fill="${fgFill}"/>`;
                }
            } else {
                inner += visualDotsMarkup;
                inner += this.appendLayeredRingsSvg(this.getFinderSpecs(count, marginPx, modSize), fgFill, bg, fmt, eyeFill);
                inner += this.appendLayeredRingsSvg(this.getAlignmentSpecs(count, marginPx, modSize), fgFill, bg, fmt, fgFill);
            }
            let logoDef = '';
            if (!isVisual && this.state.logoImg && this.logoDataUrl) {
                const { drawX, drawY, drawW, drawH, radius } = this.getLogoLayout(size);
                if (radius > 0) {
                    logoDef = `<clipPath id="qrLogoClip"><rect x="${fmt(drawX)}" y="${fmt(drawY)}" width="${fmt(drawW)}" height="${fmt(drawH)}" rx="${fmt(radius)}" ry="${fmt(radius)}"/></clipPath>`;
                    inner += `<image href="${escapeHTML(this.logoDataUrl)}" x="${fmt(drawX)}" y="${fmt(drawY)}" width="${fmt(drawW)}" height="${fmt(drawH)}" clip-path="url(#qrLogoClip)"/>`;
                } else {
                    inner += `<image href="${escapeHTML(this.logoDataUrl)}" x="${fmt(drawX)}" y="${fmt(drawY)}" width="${fmt(drawW)}" height="${fmt(drawH)}"/>`;
                }
            }

            let gradDef = '';
            if (this.state.useGradient) {
                const { x0, y0, x1, y1 } = this.getGradientCoords(size);
                gradDef = `<linearGradient id="qrFgGrad" gradientUnits="userSpaceOnUse" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"><stop offset="0%" stop-color="${fgColor1}"/><stop offset="100%" stop-color="${fgColor2}"/></linearGradient>`;
            }
            const outerDef = `<clipPath id="qrClip"><rect width="${size}" height="${size}" rx="${outerRadius}" ry="${outerRadius}"/></clipPath>`;
            const defs = `<defs>${outerDef}${visualClipDef}${gradDef}${logoDef}</defs>`;
            const body = `<g clip-path="url(#qrClip)">${inner}</g>`;
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${defs}${body}</svg>`;
        },
        async copyPngToClipboard() {
            if (!this.currentPngBlob) {
                this.showNotification('請先輸入內容以生成 QR Code！');
                return;
            }
            try {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': this.currentPngBlob })]);
                this.showNotification('QR Code 已複製 ✓');
            } catch (err) {
                console.error('QR Code 複製失敗:', err);
                this.showNotification('自動複製失敗，請改用 PNG 或 SVG 下載。', 4000);
            }
        },
        debounce(func) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = setTimeout(func, 200);
        }
    };

    document.addEventListener('DOMContentLoaded', () => MainApp.init());
})();
