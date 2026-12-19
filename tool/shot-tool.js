(function (global) {
    'use strict';

    const STORAGE_KEY = 'tool_shot_settings_v1';
    const IDB_NAME = 'shotToolBezelsDB';
    const IDB_STORE = 'bezels';

    const GRADIENTS = [
        { id: 'aurora', css: 'radial-gradient(at 20% 20%, #89d4ff 0%, transparent 55%), radial-gradient(at 80% 15%, #a78bfa 0%, transparent 52%), radial-gradient(at 55% 90%, #3b82f6 0%, transparent 60%), linear-gradient(135deg, #1d4ed8, #7c3aed)', stops: ['#3b82f6', '#7c3aed'], meshes: [['#89d4ff', 0.2, 0.2, 0.65], ['#c084fc', 0.82, 0.18, 0.62], ['#38bdf8', 0.5, 0.92, 0.68]], base: ['#1e3a8a', '#6d28d9'] },
        { id: 'sunset', css: 'radial-gradient(at 18% 22%, #fde68a 0%, transparent 52%), radial-gradient(at 82% 28%, #fb7185 0%, transparent 55%), linear-gradient(135deg, #f97316, #db2777)', meshes: [['#fef08a', 0.16, 0.22, 0.6], ['#fb7185', 0.84, 0.24, 0.62], ['#f43f5e', 0.6, 0.9, 0.65]], base: ['#ea580c', '#be185d'] },
        { id: 'ocean', css: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 52%, #1e1b4b 100%)', meshes: [['#67e8f9', 0.18, 0.18, 0.58], ['#60a5fa', 0.78, 0.3, 0.58]], base: ['#0284c7', '#1e1b4b'] },
        { id: 'mint', css: 'linear-gradient(135deg, #a7f3d0 0%, #34d399 45%, #0f766e 100%)', meshes: [['#d1fae5', 0.2, 0.18, 0.6], ['#2dd4bf', 0.8, 0.75, 0.65]], base: ['#34d399', '#115e59'] },
        { id: 'peach', css: 'linear-gradient(135deg, #ffedd5 0%, #fdba74 48%, #f472b6 100%)', meshes: [['#fef3c7', 0.22, 0.2, 0.62], ['#f9a8d4', 0.82, 0.82, 0.62]], base: ['#fdba74', '#ec4899'] },
        { id: 'sequoia', css: 'radial-gradient(at 25% 15%, #fb923c 0%, transparent 50%), radial-gradient(at 78% 78%, #1e3a8a 0%, transparent 58%), linear-gradient(135deg, #0f172a, #334155)', meshes: [['#fb923c', 0.22, 0.16, 0.52], ['#60a5fa', 0.82, 0.72, 0.55], ['#a855f7', 0.62, 0.2, 0.45]], base: ['#0f172a', '#1e293b'] },
        { id: 'lavender', css: 'linear-gradient(135deg, #e0e7ff 0%, #c4b5fd 50%, #f5d0fe 100%)', meshes: [['#ffffff', 0.22, 0.2, 0.6], ['#d8b4fe', 0.82, 0.76, 0.62]], base: ['#c7d2fe', '#f0abfc'] },
        { id: 'titanium', css: 'linear-gradient(135deg, #e5e7eb 0%, #9ca3af 55%, #4b5563 100%)', meshes: [['#f9fafb', 0.24, 0.16, 0.62], ['#d1d5db', 0.78, 0.72, 0.55]], base: ['#e5e7eb', '#374151'] },
        { id: 'midnight', css: 'radial-gradient(at 75% 20%, #3b82f6 0%, transparent 48%), radial-gradient(at 20% 85%, #8b5cf6 0%, transparent 48%), linear-gradient(135deg, #090d16, #111827)', meshes: [['#2563eb', 0.78, 0.18, 0.52], ['#7c3aed', 0.2, 0.85, 0.54]], base: ['#090d16', '#111827'] },
        { id: 'berry', css: 'linear-gradient(135deg, #4c1d95 0%, #be185d 52%, #fb7185 100%)', meshes: [['#a855f7', 0.2, 0.2, 0.55], ['#fda4af', 0.86, 0.8, 0.58]], base: ['#3b0764', '#e11d48'] },
        { id: 'sand', css: 'linear-gradient(135deg, #faf7f2 0%, #e7dfd1 55%, #cbbfb0 100%)', meshes: [['#ffffff', 0.22, 0.18, 0.6], ['#d6ccc2', 0.82, 0.8, 0.6]], base: ['#f5f0e6', '#bfb2a3'] },
        { id: 'forest', css: 'linear-gradient(135deg, #064e3b 0%, #0f766e 50%, #38bdf8 100%)', meshes: [['#34d399', 0.22, 0.22, 0.52], ['#7dd3fc', 0.82, 0.78, 0.56]], base: ['#064e3b', '#0284c7'] },
    ];

    const SOLID_SWATCHES = [
        '#ffffff', '#f5f5f7', '#e5e7eb', '#d1d5db', '#9ca3af', '#374151',
        '#1d1d1f', '#000000', '#0071e3', '#5e5ce6', '#ff375f', '#30d158',
    ];

    const RATIOS = [
        { id: 'auto', label: '自動' },
        { id: '16:9', label: '16:9', w: 1600, h: 900 },
        { id: '4:3', label: '4:3', w: 1600, h: 1200 },
        { id: '1:1', label: '1:1', w: 1200, h: 1200 },
        { id: '4:5', label: '4:5', w: 1080, h: 1350 },
        { id: '9:16', label: '9:16', w: 1080, h: 1920 },
        { id: 'custom', label: '自訂' },
    ];

    const SHADOW_DEFAULTS = {
        none: { blur: 0, offsetY: 0 },
        spread: { blur: 64, offsetY: 26 },
        hug: { blur: 14, offsetY: 6 },
    };

    const DEFAULT_STATE = {
        // Frame
        frameTab: 'official', // 'official' | 'window' | 'custom'
        // Official Apple & Samsung PNG Bezels (local manifest)
        officialBrand: 'Apple',
        officialCat: 'iPhone',
        officialModel: 'iPhone 18 Pro',
        officialFinish: 'Burgundy',
        officialVariant: 'Portrait',
        officialFit: 'cover', // 'cover' | 'contain'
        officialScreenBg: '#0b0c10',
        mediaZoom: 100,
        mediaPanX: 0,
        mediaPanY: 0,
        windowStyle: 'glass', // 'none' | 'macos' | 'glass'
        windowTheme: 'light', // 'light' | 'dark'
        // Custom PNG Bezel
        customBezelId: null,
        customScreenX: 0.05,
        customScreenY: 0.04,
        customScreenW: 0.90,
        customScreenH: 0.92,
        customScreenR: 0.08,
        // Background
        bgType: 'gradient', // 'gradient' | 'solid' | 'customGradient' | 'image' | 'transparent'
        bgGradientId: 'aurora',
        bgSolidColor: '#1d1d1f',
        bgGradColor1: '#0071e3',
        bgGradColor2: '#9333ea',
        bgGradColor3: '#ec4899',
        bgGradUse3: false,
        bgGradAngle: 135,
        bgImageBlur: 18,
        noise: 10,
        // Canvas & Layout
        ratio: 'auto',
        customW: 1600,
        customH: 1000,
        padding: 72,
        radius: 18,
        shadowStyle: 'spread', // 'none' | 'spread' | 'hug'
        shadow: 45,
        shadowCustomBlur: null,
        shadowCustomOffsetY: null,
        inset: 0,
        insetColor: '#ffffff',
        alignX: 0.5,
        alignY: 0.5,
        scale: 100,
        offsetX: 0,
        offsetY: 0,
        tiltX: 0,
        tiltY: 0,
        // Annotations
        annotTool: 'pan', // 'pan' | 'blur' | 'rect' | 'arrow'
        annotColor: '#ff3b30',
        annotBlurSize: 14,
        // Text & Watermark
        headerEnabled: false,
        headerTitle: '打造更專注的工作流程',
        headerSubtitle: '極簡、快速且完全在本機瀏覽器運算',
        headerAlign: 'center', // 'center' | 'left'
        headerTheme: 'light', // 'light' | 'dark' | 'custom'
        headerColor: '#ffffff',
        headerSize: 36,
        watermarkEnabled: false,
        watermarkText: '@easonyichenge',
        watermarkPos: 'br', // 'tl' | 'tr' | 'bl' | 'br'
        watermarkOpacity: 55,
        // Export
        exportFormat: 'png', // 'png' | 'jpeg' | 'webp'
        exportScale: 2,
    };

    const ShotTool = {
        state: { ...DEFAULT_STATE },
        dom: {},
        showNotification: null,
        sourceImage: null,
        sourceType: 'image', // 'image' | 'video'
        sourceVideoURL: null,
        sourceVideoFile: null,
        detectedVideoFps: null,
        _fpsDetectHandle: null,
        videoPlaying: false,
        videoLoop: true,
        videoMuted: true,
        annotations: [],
        activeAnnotation: null,
        videoRafId: null,
        isRecording: false,
        isWebCodecsExporting: false,
        _cancelWebCodecs: false,
        mediaRecorder: null,
        recordCanvas: null,
        recordChunks: [],
        recordRafId: null,
        sourceName: 'screenshot',
        bgImage: null,
        bgImageURL: null,
        customBezels: [], // [{ id, name, blob, width, height, screenRect }]
        customBezelImages: new Map(), // id -> HTMLImageElement
        customBezelURLs: new Map(), // id -> objectURL
        officialBezelImages: new Map(), // src -> HTMLImageElement
        officialBezelLoading: new Set(), // src currently fetching
        noiseTile: null,
        rafId: null,
        saveTimer: null,
        db: null,
        isPanning: false,
        panStart: null,
        lastCanvasSize: { w: 0, h: 0 },

        init(showNotificationCallback) {
            this.showNotification = showNotificationCallback;
            this.loadState();
            this.cacheDOM();
            if (!this.dom.panel) return;
            this.buildNoiseTile();
            this.renderDynamicOptions();
            this.syncAllControls();
            this.bindEvents();
            this.initIndexedDB().then(() => this.loadCustomBezels());
            this.renderPreview();
        },

        cacheDOM() {
            const $ = id => document.getElementById(id);
            this.dom = {
                panel: $('shotTool'),
                viewport: $('shotCanvasViewport'),
                canvas: $('shotCanvas'),
                emptyState: $('shotEmptyState'),
                sizeBadge: $('shotSizeBadge'),
                uploadInput: $('shotImageInput'),
                uploadBtn: $('shotUploadBtn'),
                resetOffsetBtn: $('shotResetOffsetBtn'),
                resetAllBtn: $('shotResetAllBtn'),
                copyBtn: $('shotCopyBtn'),
                downloadBtn: $('shotDownloadBtn'),
                exportVideoBtn: $('shotExportVideoBtn'),
                videoBar: $('shotVideoBar'),
                videoPlayBtn: $('shotVideoPlayBtn'),
                videoSeek: $('shotVideoSeek'),
                videoTime: $('shotVideoTime'),
                videoMuteBtn: $('shotVideoMuteBtn'),
                videoLoopBtn: $('shotVideoLoopBtn'),
                recordStatus: $('shotRecordStatus'),
                recordText: $('shotRecordText'),
                recordBar: $('shotRecordBar'),
                exportOptions: $('shotExportOptions'),
                exportFormatSeg: $('shotExportFormat'),
                exportScaleSeg: $('shotExportScale'),
                // Frame
                frameTabSeg: $('shotFrameTab'),
                officialSub: $('shotOfficialSub'),
                windowSub: $('shotWindowSub'),
                customSub: $('shotCustomSub'),
                // Official Apple & Samsung PNG Bezels
                officialBrandSelect: $('shotOfficialBrand'),
                officialCatSelect: $('shotOfficialCat'),
                officialModelSelect: $('shotOfficialModel'),
                officialFinishSelect: $('shotOfficialFinish'),
                officialVariantWrap: $('shotOfficialVariantWrap'),
                officialVariantSelect: $('shotOfficialVariant'),
                officialMeta: $('shotOfficialMeta'),
                officialFitSeg: $('shotOfficialFit'),
                officialScreenBgRow: $('shotOfficialScreenBgRow'),
                officialScreenBg: $('shotOfficialScreenBg'),
                mediaZoom: $('shotMediaZoom'),
                mediaZoomVal: $('shotMediaZoomVal'),
                mediaPanX: $('shotMediaPanX'),
                mediaPanXVal: $('shotMediaPanXVal'),
                mediaPanY: $('shotMediaPanY'),
                mediaPanYVal: $('shotMediaPanYVal'),
                mediaResetBtn: $('shotMediaResetBtn'),
                windowStyleSeg: $('shotWindowStyle'),
                windowThemeSeg: $('shotWindowTheme'),
                // Custom PNG
                customBezelInput: $('shotCustomBezelInput'),
                customBezelList: $('shotCustomBezelList'),
                customDetectBtn: $('shotCustomDetectBtn'),
                customScreenControls: $('shotCustomScreenControls'),
                customScreenX: $('shotCustomScreenX'),
                customScreenY: $('shotCustomScreenY'),
                customScreenW: $('shotCustomScreenW'),
                customScreenH: $('shotCustomScreenH'),
                customScreenR: $('shotCustomScreenR'),
                customScreenXVal: $('shotCustomScreenXVal'),
                customScreenYVal: $('shotCustomScreenYVal'),
                customScreenWVal: $('shotCustomScreenWVal'),
                customScreenHVal: $('shotCustomScreenHVal'),
                customScreenRVal: $('shotCustomScreenRVal'),
                // Background
                bgTypeSeg: $('shotBgType'),
                bgGradSub: $('shotBgGradSub'),
                bgSolidSub: $('shotBgSolidSub'),
                bgCustomGradSub: $('shotBgCustomGradSub'),
                bgImageSub: $('shotBgImageSub'),
                bgGradGrid: $('shotBgGradGrid'),
                bgSolidGrid: $('shotBgSolidGrid'),
                bgSolidPicker: $('shotBgSolidPicker'),
                bgSolidHex: $('shotBgSolidHex'),
                bgGradC1: $('shotBgGradC1'),
                bgGradC2: $('shotBgGradC2'),
                bgGradC3: $('shotBgGradC3'),
                bgGradUse3: $('shotBgGradUse3'),
                bgGradC3Wrap: $('shotBgGradC3Wrap'),
                bgGradAngle: $('shotBgGradAngle'),
                bgGradAngleVal: $('shotBgGradAngleVal'),
                bgImageInput: $('shotBgImageInput'),
                bgImageClear: $('shotBgImageClear'),
                bgImageBlur: $('shotBgImageBlur'),
                bgImageBlurVal: $('shotBgImageBlurVal'),
                noise: $('shotNoise'),
                noiseVal: $('shotNoiseVal'),
                // Layout
                ratioGrid: $('shotRatioGrid'),
                customRatioRow: $('shotCustomRatioRow'),
                customW: $('shotCustomW'),
                customH: $('shotCustomH'),
                padding: $('shotPadding'),
                paddingVal: $('shotPaddingVal'),
                radiusRow: $('shotRadiusRow'),
                radius: $('shotRadius'),
                radiusVal: $('shotRadiusVal'),
                shadowStyleGrid: $('shotShadowStyleGrid'),
                shadowTweakBtn: $('shotShadowTweakBtn'),
                shadowOpacityRow: $('shotShadowOpacityRow'),
                shadowTweakPanel: $('shotShadowTweakPanel'),
                shadow: $('shotShadow'),
                shadowVal: $('shotShadowVal'),
                shadowBlur: $('shotShadowBlur'),
                shadowBlurVal: $('shotShadowBlurVal'),
                shadowOffsetY: $('shotShadowOffsetY'),
                shadowOffsetYVal: $('shotShadowOffsetYVal'),
                insetRow: $('shotInsetRow'),
                inset: $('shotInset'),
                insetVal: $('shotInsetVal'),
                insetColorRow: $('shotInsetColorRow'),
                insetColor: $('shotInsetColor'),
                alignGrid: $('shotAlignGrid'),
                scale: $('shotScale'),
                scaleVal: $('shotScaleVal'),
                tiltPresets: $('shotTiltPresets'),
                tiltY: $('shotTiltY'),
                tiltYVal: $('shotTiltYVal'),
                tiltX: $('shotTiltX'),
                tiltXVal: $('shotTiltXVal'),
                // Annotations
                annotToolSeg: $('shotAnnotTool'),
                annotSwatches: $('shotAnnotSwatches'),
                annotColor: $('shotAnnotColor'),
                annotBlurSize: $('shotAnnotBlurSize'),
                annotBlurSizeVal: $('shotAnnotBlurSizeVal'),
                annotCount: $('shotAnnotCount'),
                annotUndo: $('shotAnnotUndo'),
                annotClear: $('shotAnnotClear'),
                // Text & Watermark
                headerEnabled: $('shotHeaderEnabled'),
                headerSub: $('shotHeaderSub'),
                headerTitle: $('shotHeaderTitle'),
                headerSubtitle: $('shotHeaderSubtitle'),
                headerAlignSeg: $('shotHeaderAlign'),
                headerThemeSeg: $('shotHeaderTheme'),
                headerColorWrap: $('shotHeaderColorWrap'),
                headerColor: $('shotHeaderColor'),
                headerSize: $('shotHeaderSize'),
                headerSizeVal: $('shotHeaderSizeVal'),
                watermarkEnabled: $('shotWatermarkEnabled'),
                watermarkSub: $('shotWatermarkSub'),
                watermarkText: $('shotWatermarkText'),
                watermarkPosSeg: $('shotWatermarkPos'),
                watermarkOpacity: $('shotWatermarkOpacity'),
                watermarkOpacityVal: $('shotWatermarkOpacityVal'),
            };
        },

        loadState() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return;
                const saved = JSON.parse(raw);
                if (saved && typeof saved === 'object') {
                    this.state = { ...DEFAULT_STATE, ...saved };
                    if (this.state.frameTab === 'device') this.state.frameTab = 'official';
                    if (this.state.windowStyle === 'browser') this.state.windowStyle = 'macos';
                    if (!SHADOW_DEFAULTS[this.state.shadowStyle]) this.state.shadowStyle = 'spread';
                }
            } catch (e) {
                console.warn('ShotTool loadState failed:', e);
            }
        },

        saveState() {
            clearTimeout(this.saveTimer);
            this.saveTimer = setTimeout(() => {
                try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
                } catch (e) {
                    console.warn('ShotTool saveState failed:', e);
                }
            }, 250);
        },

        buildNoiseTile() {
            const tile = document.createElement('canvas');
            tile.width = 160;
            tile.height = 160;
            const ctx = tile.getContext('2d');
            const img = ctx.createImageData(tile.width, tile.height);
            const data = img.data;
            for (let i = 0; i < data.length; i += 4) {
                const v = Math.floor(Math.random() * 256);
                data[i] = v;
                data[i + 1] = v;
                data[i + 2] = v;
                data[i + 3] = 255;
            }
            ctx.putImageData(img, 0, 0);
            this.noiseTile = tile;
        },

        renderDynamicOptions() {
            // Gradient swatches
            this.dom.bgGradGrid.innerHTML = GRADIENTS.map(g => `
                <button type="button" class="shot-swatch" data-grad="${g.id}" title="${g.id}" style="background: ${g.css}"></button>
            `).join('');

            // Solid swatches
            this.dom.bgSolidGrid.innerHTML = SOLID_SWATCHES.map(hex => `
                <button type="button" class="shot-swatch" data-solid="${hex}" title="${hex}" style="background: ${hex}"></button>
            `).join('');

            // Ratio chips
            this.dom.ratioGrid.innerHTML = RATIOS.map(r => `
                <button type="button" class="shot-chip-btn" data-ratio="${r.id}">${r.label}</button>
            `).join('');

            // 9-grid alignment
            const cells = [];
            [0, 0.5, 1].forEach(ay => {
                [0, 0.5, 1].forEach(ax => {
                    cells.push(`<button type="button" class="shot-align-cell" data-ax="${ax}" data-ay="${ay}" aria-label="對齊 ${ax},${ay}"></button>`);
                });
            });
            this.dom.alignGrid.innerHTML = cells.join('');

            // Annotation color swatches
            const annotColors = ['#ff3b30', '#0071e3', '#ffcc00', '#34c759', '#ffffff'];
            this.dom.annotSwatches.innerHTML = annotColors.map(hex => `
                <button type="button" class="shot-mini-swatch" data-acolor="${hex}" title="${hex}" style="background:${hex}"></button>
            `).join('');
        },

        getOfficialManifest() {
            if (Array.isArray(global.OFFICIAL_BEZELS_MANIFEST)) return global.OFFICIAL_BEZELS_MANIFEST;
            if (Array.isArray(global.APPLE_BEZELS_MANIFEST)) return global.APPLE_BEZELS_MANIFEST;
            return [];
        },

        encodeBezelUrl(relPath) {
            return './' + relPath.split('/').map(encodeURIComponent).join('/');
        },

        populateOfficialSelectors() {
            const d = this.dom;
            const list = this.getOfficialManifest();
            if (!list.length) {
                d.officialBrandSelect.innerHTML = '<option value="">未找到</option>';
                d.officialCatSelect.innerHTML = '';
                d.officialModelSelect.innerHTML = '';
                d.officialFinishSelect.innerHTML = '';
                d.officialVariantWrap.classList.add('hidden');
                d.officialMeta.innerHTML = '<span>請將裝置 PNG 放進 tool/ 資料夾</span>';
                return;
            }

            const brandOrder = ['Apple', 'Samsung', 'Google'];
            const brandsSet = new Set(list.map(e => e.brand || 'Apple'));
            const brands = brandOrder.filter(b => brandsSet.has(b)).concat(Array.from(brandsSet).filter(b => !brandOrder.includes(b)));
            if (!brands.includes(this.state.officialBrand)) this.state.officialBrand = brands[0];
            d.officialBrandSelect.innerHTML = brands.map(b => `<option value="${b}">${b}</option>`).join('');
            d.officialBrandSelect.value = this.state.officialBrand;

            const inBrand = list.filter(e => (e.brand || 'Apple') === this.state.officialBrand);
            const preferredOrder = ['iPhone', 'iPad', 'MacBook', 'iMac', 'Studio Display', 'Apple Watch', 'Apple TV', 'Galaxy S', 'Galaxy Z', 'Galaxy Tab', 'Pixel 11', 'Pixel 10'];
            const catsSet = new Set(inBrand.map(e => e.cat));
            const cats = preferredOrder.filter(c => catsSet.has(c)).concat(Array.from(catsSet).filter(c => !preferredOrder.includes(c)));
            if (!cats.includes(this.state.officialCat)) this.state.officialCat = cats[0];
            d.officialCatSelect.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
            d.officialCatSelect.value = this.state.officialCat;

            const inCat = inBrand.filter(e => e.cat === this.state.officialCat);
            const models = Array.from(new Set(inCat.map(e => e.model)));
            if (!models.includes(this.state.officialModel)) this.state.officialModel = models[0];
            d.officialModelSelect.innerHTML = models.map(m => `<option value="${m.replace(/"/g, '&quot;')}">${m}</option>`).join('');
            d.officialModelSelect.value = this.state.officialModel;

            const inModel = inCat.filter(e => e.model === this.state.officialModel);
            const finishes = Array.from(new Set(inModel.map(e => e.finish)));
            if (!finishes.includes(this.state.officialFinish)) this.state.officialFinish = finishes[0];
            d.officialFinishSelect.innerHTML = finishes.map(f => `<option value="${f.replace(/"/g, '&quot;')}">${f}</option>`).join('');
            d.officialFinishSelect.value = this.state.officialFinish;

            const inFinish = inModel.filter(e => e.finish === this.state.officialFinish);
            const variants = Array.from(new Set(inFinish.map(e => e.variant)));
            if (!variants.includes(this.state.officialVariant)) this.state.officialVariant = variants[0];
            d.officialVariantWrap.classList.toggle('hidden', variants.length <= 1);
            d.officialVariantSelect.innerHTML = variants.map(v => `<option value="${v.replace(/"/g, '&quot;')}">${v}</option>`).join('');
            d.officialVariantSelect.value = this.state.officialVariant;

            const entry = inFinish.find(e => e.variant === this.state.officialVariant) || inFinish[0];
            if (entry) {
                d.officialMeta.innerHTML = `<span>${entry.w} × ${entry.h} px</span><span>共 ${list.length} 款裝置外框</span>`;
                this.ensureOfficialImageLoaded(entry);
            }
        },

        getActiveOfficialEntry() {
            const list = this.getOfficialManifest();
            if (!list.length) return null;
            return list.find(e =>
                (e.brand || 'Apple') === this.state.officialBrand &&
                e.cat === this.state.officialCat &&
                e.model === this.state.officialModel &&
                e.finish === this.state.officialFinish &&
                e.variant === this.state.officialVariant
            ) || list.find(e =>
                (e.brand || 'Apple') === this.state.officialBrand &&
                e.cat === this.state.officialCat &&
                e.model === this.state.officialModel
            ) || list[0];
        },

        loadOneBezelUrl(relSrc) {
            if (!relSrc) return null;
            if (this.officialBezelImages.has(relSrc)) return this.officialBezelImages.get(relSrc);
            if (this.officialBezelLoading.has(relSrc)) return null;
            this.officialBezelLoading.add(relSrc);
            const img = new Image();
            img.decoding = 'async';
            img.src = this.encodeBezelUrl(relSrc);
            img.onload = () => {
                this.officialBezelLoading.delete(relSrc);
                this.officialBezelImages.set(relSrc, img);
                this.scheduleRender();
            };
            img.onerror = () => {
                this.officialBezelLoading.delete(relSrc);
                this.showNotification?.(`找不到外框檔：${relSrc}`, 4000);
            };
            return null;
        },

        ensureOfficialImageLoaded(entry) {
            if (!entry) return { base: null, fore: null };
            const base = this.loadOneBezelUrl(entry.src);
            const fore = entry.foreSrc ? this.loadOneBezelUrl(entry.foreSrc) : null;
            return { base, fore };
        },

        drawOfficialBezelSubject(ctx, areaX, areaY, areaW, areaH, scaleFactor) {
            const s = this.state;
            const entry = this.getActiveOfficialEntry();
            if (!entry) {
                this.drawWindowSubject(ctx, areaX, areaY, areaW, areaH, scaleFactor);
                return;
            }
            const { base: bezelImg, fore: foreImg } = this.ensureOfficialImageLoaded(entry);
            const needsFore = Boolean(entry.foreSrc);
            if (!bezelImg || (needsFore && !foreImg)) {
                const fit = Math.min((areaW * scaleFactor) / entry.w, (areaH * scaleFactor) / entry.h);
                const bw = entry.w * fit;
                const bh = entry.h * fit;
                const x = areaX + (areaW - bw) * s.alignX + s.offsetX;
                const y = areaY + (areaH - bh) * s.alignY + s.offsetY;
                ctx.save();
                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                ctx.beginPath();
                ctx.roundRect(x, y, bw, bh, 24);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.85)';
                ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('載入官方外框中…', x + bw / 2, y + bh / 2);
                ctx.restore();
                return;
            }

            const fit = Math.min((areaW * scaleFactor) / entry.w, (areaH * scaleFactor) / entry.h);
            const bw = entry.w * fit;
            const bh = entry.h * fit;
            const x = areaX + (areaW - bw) * s.alignX + s.offsetX;
            const y = areaY + (areaH - bh) * s.alignY + s.offsetY;

            const sx = x + bw * entry.sx;
            const sy = y + bh * entry.sy;
            const sw = bw * entry.sw;
            const sh = bh * entry.sh;
            const minScreen = Math.min(sw, sh);
            const sr = Array.isArray(entry.r) ? entry.r.map(v => minScreen * v) : minScreen * (entry.r || 0);
            const fx = entry.fx != null ? x + bw * entry.fx : sx;
            const fy = entry.fy != null ? y + bh * entry.fy : sy;
            const fw = entry.fw != null ? bw * entry.fw : sw;
            const fh = entry.fh != null ? bh * entry.fh : sh;

            const shadow = this.getShadowSpec();

            if (entry.foreSrc && entry.cropW && entry.cropH) {
                // Samsung 2-layer official emulator skin:
                // Crop out dark navy backdrop + brand text cleanly with bodyR / per-corner bodyRadii clip!
                const minSide = Math.min(bw, bh);
                const br = Array.isArray(entry.bodyRadii)
                    ? entry.bodyRadii.map(v => minSide * v)
                    : minSide * (entry.bodyR || 0.04);
                if (shadow) {
                    ctx.save();
                    ctx.shadowColor = shadow.color;
                    ctx.shadowBlur = shadow.blur;
                    ctx.shadowOffsetX = shadow.offsetX;
                    ctx.shadowOffsetY = shadow.offsetY;
                    ctx.fillStyle = '#0a0b0e';
                    ctx.beginPath();
                    ctx.roundRect(x, y, bw, bh, br);
                    ctx.fill();
                    ctx.restore();
                }

                // 1. Clipped metallic body frame
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(x, y, bw, bh, br);
                ctx.clip();
                ctx.drawImage(bezelImg, entry.cropX, entry.cropY, entry.cropW, entry.cropH, x, y, bw, bh);

                // 2. Screenshot / video inside exact display rect
                ctx.save();
                this.drawScreenMedia(ctx, this.sourceImage, sx, sy, sw, sh, s.officialFit, s.officialScreenBg);
                ctx.restore();

                // 3. Official foreground mask (punch-hole camera, curved screen corners, hinge cutouts)
                if (foreImg) {
                    ctx.drawImage(foreImg, fx, fy, fw, fh);
                }
                ctx.restore();
                return;
            }

            // Standard Apple single-layer transparent-screen Product Bezel PNG
            if (shadow) {
                ctx.save();
                ctx.shadowColor = shadow.color;
                ctx.shadowBlur = shadow.blur;
                ctx.shadowOffsetX = shadow.offsetX;
                ctx.shadowOffsetY = shadow.offsetY;
                ctx.drawImage(bezelImg, x, y, bw, bh);
                ctx.restore();
            }

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(sx, sy, sw, sh, sr);
            ctx.clip();
            this.drawScreenMedia(ctx, this.sourceImage, sx, sy, sw, sh, s.officialFit, s.officialScreenBg);
            ctx.restore();

            ctx.drawImage(bezelImg, x, y, bw, bh);
            if (foreImg) {
                ctx.drawImage(foreImg, fx, fy, fw, fh);
            }
        },

        syncAllControls() {
            const s = this.state;
            const d = this.dom;

            const setSeg = (container, attr, value) => {
                if (!container) return;
                container.querySelectorAll('button').forEach(btn => {
                    btn.classList.toggle('active', String(btn.dataset[attr]) === String(value));
                });
            };

            // Frame
            setSeg(d.frameTabSeg, 'tab', s.frameTab);
            d.officialSub.classList.toggle('hidden', s.frameTab !== 'official');
            d.windowSub.classList.toggle('hidden', s.frameTab !== 'window');
            d.customSub.classList.toggle('hidden', s.frameTab !== 'custom');

            // Official Apple PNG bezels
            this.populateOfficialSelectors();
            setSeg(d.officialFitSeg, 'fit', s.officialFit);
            d.officialScreenBg.value = s.officialScreenBg;
            d.officialScreenBgRow.classList.toggle('hidden', s.officialFit !== 'contain');

            setSeg(d.windowStyleSeg, 'style', s.windowStyle);
            setSeg(d.windowThemeSeg, 'theme', s.windowTheme);

            // Custom bezel
            d.customScreenControls.classList.toggle('hidden', !s.customBezelId);
            d.customScreenX.value = Math.round(s.customScreenX * 1000);
            d.customScreenY.value = Math.round(s.customScreenY * 1000);
            d.customScreenW.value = Math.round(s.customScreenW * 1000);
            d.customScreenH.value = Math.round(s.customScreenH * 1000);
            d.customScreenR.value = Math.round(s.customScreenR * 1000);
            d.customScreenXVal.textContent = `${(s.customScreenX * 100).toFixed(1)}%`;
            d.customScreenYVal.textContent = `${(s.customScreenY * 100).toFixed(1)}%`;
            d.customScreenWVal.textContent = `${(s.customScreenW * 100).toFixed(1)}%`;
            d.customScreenHVal.textContent = `${(s.customScreenH * 100).toFixed(1)}%`;
            d.customScreenRVal.textContent = `${(s.customScreenR * 100).toFixed(1)}%`;

            // Background
            setSeg(d.bgTypeSeg, 'bg', s.bgType);
            d.bgGradSub.classList.toggle('hidden', s.bgType !== 'gradient');
            d.bgSolidSub.classList.toggle('hidden', s.bgType !== 'solid');
            d.bgCustomGradSub.classList.toggle('hidden', s.bgType !== 'customGradient');
            d.bgImageSub.classList.toggle('hidden', s.bgType !== 'image');

            d.bgGradGrid.querySelectorAll('.shot-swatch').forEach(sw => {
                sw.classList.toggle('active', sw.dataset.grad === s.bgGradientId);
            });
            d.bgSolidGrid.querySelectorAll('.shot-swatch').forEach(sw => {
                sw.classList.toggle('active', sw.dataset.solid.toLowerCase() === s.bgSolidColor.toLowerCase());
            });
            d.bgSolidPicker.value = s.bgSolidColor;
            d.bgSolidHex.value = s.bgSolidColor;
            d.bgGradC1.value = s.bgGradColor1;
            d.bgGradC2.value = s.bgGradColor2;
            d.bgGradC3.value = s.bgGradColor3;
            d.bgGradUse3.checked = s.bgGradUse3;
            d.bgGradC3Wrap.classList.toggle('hidden', !s.bgGradUse3);
            d.bgGradAngle.value = s.bgGradAngle;
            d.bgGradAngleVal.textContent = `${s.bgGradAngle}°`;
            d.bgImageBlur.value = s.bgImageBlur;
            d.bgImageBlurVal.textContent = `${s.bgImageBlur}px`;
            d.bgImageClear.style.display = this.bgImage ? '' : 'none';
            d.noise.value = s.noise;
            d.noiseVal.textContent = `${s.noise}%`;

            // Layout
            d.ratioGrid.querySelectorAll('.shot-chip-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.ratio === s.ratio);
            });
            d.customRatioRow.classList.toggle('hidden', s.ratio !== 'custom');
            d.customW.value = s.customW;
            d.customH.value = s.customH;
            d.padding.value = s.padding;
            d.paddingVal.textContent = `${s.padding}px`;
            const isWindow = s.frameTab === 'window';
            d.radiusRow.classList.toggle('hidden', !isWindow);
            d.insetRow.classList.toggle('hidden', !isWindow);
            d.insetColorRow.classList.toggle('hidden', !isWindow || s.inset <= 0);
            d.radius.value = s.radius;
            d.radiusVal.textContent = `${s.radius}px`;
            const shadowStyle = SHADOW_DEFAULTS[s.shadowStyle] ? s.shadowStyle : 'spread';
            const isNoShadow = shadowStyle === 'none';
            const strength = (s.shadow || 0) / 100;
            const autoBlur = shadowStyle === 'spread' ? Math.round(24 + strength * 84)
                : (shadowStyle === 'hug' ? Math.round(6 + strength * 18) : 0);
            const autoOffsetY = shadowStyle === 'spread' ? Math.round(10 + strength * 32)
                : (shadowStyle === 'hug' ? Math.round(2 + strength * 9) : 0);
            const effBlur = s.shadowCustomBlur ?? autoBlur;
            const effOffsetY = s.shadowCustomOffsetY ?? autoOffsetY;
            d.shadowStyleGrid?.querySelectorAll('.shot-shadow-card').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.shadow === shadowStyle);
            });
            d.shadowOpacityRow?.classList.toggle('hidden', isNoShadow);
            d.shadowTweakBtn?.classList.toggle('hidden', isNoShadow);
            if (isNoShadow) {
                d.shadowTweakPanel?.classList.add('hidden');
                d.shadowTweakBtn?.classList.remove('active');
                d.shadowTweakBtn?.setAttribute('aria-expanded', 'false');
            }
            d.shadow.value = s.shadow;
            d.shadowVal.textContent = `${s.shadow}%`;
            if (d.shadowBlur) {
                d.shadowBlur.value = effBlur;
                d.shadowBlurVal.textContent = `${effBlur}px`;
            }
            if (d.shadowOffsetY) {
                d.shadowOffsetY.value = effOffsetY;
                d.shadowOffsetYVal.textContent = `${effOffsetY}px`;
            }
            d.inset.value = s.inset;
            d.insetVal.textContent = `${s.inset}px`;
            d.insetColor.value = s.insetColor;
            d.alignGrid.querySelectorAll('.shot-align-cell').forEach(cell => {
                cell.classList.toggle('active', Number(cell.dataset.ax) === s.alignX && Number(cell.dataset.ay) === s.alignY);
            });
            d.scale.value = s.scale;
            d.scaleVal.textContent = `${s.scale}%`;

            // Screen media zoom / pan
            d.mediaZoom.value = s.mediaZoom;
            d.mediaZoomVal.textContent = `${s.mediaZoom}%`;
            d.mediaPanX.value = s.mediaPanX;
            d.mediaPanXVal.textContent = `${s.mediaPanX}%`;
            d.mediaPanY.value = s.mediaPanY;
            d.mediaPanYVal.textContent = `${s.mediaPanY}%`;

            // 3D Tilt
            d.tiltY.value = s.tiltY;
            d.tiltYVal.textContent = `${s.tiltY}°`;
            d.tiltX.value = s.tiltX;
            d.tiltXVal.textContent = `${s.tiltX}°`;
            d.tiltPresets.querySelectorAll('button').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tilt === `${s.tiltY},${s.tiltX}`);
            });

            // Annotations
            setSeg(d.annotToolSeg, 'atool', s.annotTool);
            d.viewport.classList.toggle('is-annotating', s.annotTool !== 'pan');
            d.annotColor.value = s.annotColor;
            d.annotSwatches.querySelectorAll('.shot-mini-swatch').forEach(sw => {
                sw.classList.toggle('active', sw.dataset.acolor.toLowerCase() === s.annotColor.toLowerCase());
            });
            d.annotBlurSize.value = s.annotBlurSize;
            d.annotBlurSizeVal.textContent = `${s.annotBlurSize}px`;
            d.annotCount.textContent = this.annotations.length ? `已標註 ${this.annotations.length} 項` : '尚無標註';

            // Text & Watermark
            d.headerEnabled.checked = s.headerEnabled;
            d.headerSub.classList.toggle('hidden', !s.headerEnabled);
            d.headerTitle.value = s.headerTitle;
            d.headerSubtitle.value = s.headerSubtitle;
            setSeg(d.headerAlignSeg, 'halign', s.headerAlign);
            setSeg(d.headerThemeSeg, 'htheme', s.headerTheme);
            d.headerColorWrap.classList.toggle('hidden', s.headerTheme !== 'custom');
            d.headerColor.value = s.headerColor;
            d.headerSize.value = s.headerSize;
            d.headerSizeVal.textContent = `${s.headerSize}px`;

            d.watermarkEnabled.checked = s.watermarkEnabled;
            d.watermarkSub.classList.toggle('hidden', !s.watermarkEnabled);
            d.watermarkText.value = s.watermarkText;
            setSeg(d.watermarkPosSeg, 'wpos', s.watermarkPos);
            d.watermarkOpacity.value = s.watermarkOpacity;
            d.watermarkOpacityVal.textContent = `${s.watermarkOpacity}%`;

            // Export
            setSeg(d.exportFormatSeg, 'fmt', s.exportFormat);
            setSeg(d.exportScaleSeg, 'scale', s.exportScale);
            this.syncVideoUI();
        },

        updateState(patch) {
            Object.assign(this.state, patch);
            this.syncAllControls();
            this.saveState();
            this.scheduleRender();
        },

        bindEvents() {
            const d = this.dom;

            // Upload / Reset
            d.uploadBtn.addEventListener('click', () => d.uploadInput.click());
            d.emptyState.addEventListener('click', () => d.uploadInput.click());
            d.uploadInput.addEventListener('change', e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) this.loadSourceFile(file);
            });
            d.resetOffsetBtn.addEventListener('click', () => {
                this.updateState({ offsetX: 0, offsetY: 0, alignX: 0.5, alignY: 0.5, scale: 100 });
            });
            d.resetAllBtn.addEventListener('click', () => {
                if (this.isExportLocked()) return;
                this.state = { ...DEFAULT_STATE };
                this.annotations = [];
                this.activeAnnotation = null;
                this.syncAllControls();
                this.saveState();
                this.scheduleRender();
                this.showNotification?.('已還原預設參數');
            });

            // Drag-and-drop image on viewport
            d.viewport.addEventListener('dragover', e => {
                e.preventDefault();
                if (this.isExportLocked()) return;
                d.viewport.classList.add('is-dragover');
            });
            d.viewport.addEventListener('dragleave', e => {
                if (!d.viewport.contains(e.relatedTarget)) d.viewport.classList.remove('is-dragover');
            });
            d.viewport.addEventListener('drop', e => {
                e.preventDefault();
                d.viewport.classList.remove('is-dragover');
                if (this.isExportLocked()) return;
                const file = e.dataTransfer?.files?.[0];
                if (file) this.loadSourceFile(file);
            });

            // Pan offset OR draw annotations directly on preview canvas
            const clientToNorm = e => {
                const rect = d.canvas.getBoundingClientRect();
                return {
                    x: rect.width ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0,
                    y: rect.height ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : 0,
                };
            };
            d.canvas.addEventListener('pointerdown', e => {
                if (e.button !== 0 || !this.sourceImage || this.isExportLocked()) return;
                d.canvas.setPointerCapture(e.pointerId);
                if (this.state.annotTool !== 'pan') {
                    const pt = clientToNorm(e);
                    this.activeAnnotation = {
                        type: this.state.annotTool,
                        x0: pt.x, y0: pt.y,
                        x1: pt.x, y1: pt.y,
                        color: this.state.annotColor,
                        blurSize: this.state.annotBlurSize,
                    };
                    this.scheduleRender();
                    return;
                }
                this.isPanning = true;
                this.panStart = { x: e.clientX, y: e.clientY, ox: this.state.offsetX, oy: this.state.offsetY };
                d.viewport.classList.add('is-panning');
            });
            d.canvas.addEventListener('pointermove', e => {
                if (this.activeAnnotation) {
                    const pt = clientToNorm(e);
                    this.activeAnnotation.x1 = pt.x;
                    this.activeAnnotation.y1 = pt.y;
                    this.scheduleRender();
                    return;
                }
                if (!this.isPanning || !this.panStart) return;
                const rect = d.canvas.getBoundingClientRect();
                const ratioX = rect.width ? (this.lastCanvasSize.w / rect.width) : 1;
                const ratioY = rect.height ? (this.lastCanvasSize.h / rect.height) : 1;
                const dx = (e.clientX - this.panStart.x) * ratioX;
                const dy = (e.clientY - this.panStart.y) * ratioY;
                this.state.offsetX = Math.round(this.panStart.ox + dx);
                this.state.offsetY = Math.round(this.panStart.oy + dy);
                this.scheduleRender();
            });
            const endPointer = () => {
                if (this.activeAnnotation) {
                    const a = this.activeAnnotation;
                    const dist = Math.hypot((a.x1 - a.x0) * this.lastCanvasSize.w, (a.y1 - a.y0) * this.lastCanvasSize.h);
                    if (dist > 6) {
                        this.annotations.push(a);
                    }
                    this.activeAnnotation = null;
                    this.syncAllControls();
                    this.scheduleRender();
                    return;
                }
                if (!this.isPanning) return;
                this.isPanning = false;
                this.panStart = null;
                d.viewport.classList.remove('is-panning');
                this.saveState();
            };
            d.canvas.addEventListener('pointerup', endPointer);
            d.canvas.addEventListener('pointercancel', endPointer);
            d.canvas.addEventListener('dblclick', () => {
                if (this.isExportLocked() || this.state.annotTool !== 'pan') return;
                this.updateState({ offsetX: 0, offsetY: 0 });
                this.showNotification?.('已重設圖片偏移位置');
            });

            // Frame segmented controls
            const bindSeg = (container, attr, fn) => {
                container.addEventListener('click', e => {
                    const btn = e.target.closest('button');
                    if (!btn || !(attr in btn.dataset)) return;
                    fn(btn.dataset[attr]);
                });
            };

            bindSeg(d.frameTabSeg, 'tab', v => this.updateState({ frameTab: v }));
            // Official Apple & Samsung PNG selectors
            d.officialBrandSelect.addEventListener('change', e => {
                this.state.officialBrand = e.target.value;
                this.populateOfficialSelectors();
                this.saveState();
                this.scheduleRender();
            });
            d.officialCatSelect.addEventListener('change', e => {
                this.state.officialCat = e.target.value;
                this.populateOfficialSelectors();
                this.saveState();
                this.scheduleRender();
            });
            d.officialModelSelect.addEventListener('change', e => {
                this.state.officialModel = e.target.value;
                this.populateOfficialSelectors();
                this.saveState();
                this.scheduleRender();
            });
            d.officialFinishSelect.addEventListener('change', e => {
                this.state.officialFinish = e.target.value;
                this.populateOfficialSelectors();
                this.saveState();
                this.scheduleRender();
            });
            d.officialVariantSelect.addEventListener('change', e => {
                this.state.officialVariant = e.target.value;
                this.populateOfficialSelectors();
                this.saveState();
                this.scheduleRender();
            });
            bindSeg(d.officialFitSeg, 'fit', v => this.updateState({ officialFit: v }));
            d.officialScreenBg.addEventListener('input', e => this.updateState({ officialScreenBg: e.target.value }));

            bindSeg(d.windowStyleSeg, 'style', v => this.updateState({ windowStyle: v }));
            bindSeg(d.windowThemeSeg, 'theme', v => this.updateState({ windowTheme: v }));

            // Custom PNG Bezel
            d.customBezelInput.addEventListener('change', e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) this.importCustomBezel(file);
            });
            d.customDetectBtn.addEventListener('click', () => {
                const bezel = this.customBezels.find(b => b.id === this.state.customBezelId);
                const img = bezel && this.customBezelImages.get(bezel.id);
                if (!img) return;
                const rect = this.detectTransparentScreenBounds(img);
                this.updateState({
                    customScreenX: rect.x,
                    customScreenY: rect.y,
                    customScreenW: rect.w,
                    customScreenH: rect.h,
                    customScreenR: rect.r,
                });
                this.persistCustomBezelRect(bezel.id, rect);
                this.showNotification?.('已重新偵測透明螢幕區域');
            });
            const bindCustomRect = (el, key) => {
                el.addEventListener('input', e => {
                    const val = Number(e.target.value) / 1000;
                    this.state[key] = val;
                    this.syncAllControls();
                    this.scheduleRender();
                    this.saveState();
                    if (this.state.customBezelId) {
                        this.persistCustomBezelRect(this.state.customBezelId, {
                            x: this.state.customScreenX,
                            y: this.state.customScreenY,
                            w: this.state.customScreenW,
                            h: this.state.customScreenH,
                            r: this.state.customScreenR,
                        });
                    }
                });
            };
            bindCustomRect(d.customScreenX, 'customScreenX');
            bindCustomRect(d.customScreenY, 'customScreenY');
            bindCustomRect(d.customScreenW, 'customScreenW');
            bindCustomRect(d.customScreenH, 'customScreenH');
            bindCustomRect(d.customScreenR, 'customScreenR');

            // Background
            bindSeg(d.bgTypeSeg, 'bg', v => this.updateState({ bgType: v }));
            d.bgGradGrid.addEventListener('click', e => {
                const sw = e.target.closest('.shot-swatch');
                if (!sw) return;
                this.updateState({ bgGradientId: sw.dataset.grad });
            });
            d.bgSolidGrid.addEventListener('click', e => {
                const sw = e.target.closest('.shot-swatch');
                if (!sw) return;
                this.updateState({ bgSolidColor: sw.dataset.solid });
            });
            d.bgSolidPicker.addEventListener('input', e => this.updateState({ bgSolidColor: e.target.value }));
            d.bgSolidHex.addEventListener('change', e => {
                const hex = e.target.value.trim();
                if (/^#[0-9a-f]{6}$/i.test(hex)) this.updateState({ bgSolidColor: hex });
            });
            d.bgGradC1.addEventListener('input', e => this.updateState({ bgGradColor1: e.target.value }));
            d.bgGradC2.addEventListener('input', e => this.updateState({ bgGradColor2: e.target.value }));
            d.bgGradC3.addEventListener('input', e => this.updateState({ bgGradColor3: e.target.value }));
            d.bgGradUse3.addEventListener('change', e => this.updateState({ bgGradUse3: e.target.checked }));
            d.bgGradAngle.addEventListener('input', e => this.updateState({ bgGradAngle: Number(e.target.value) }));
            d.bgImageInput.addEventListener('change', e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) this.loadBgImageFile(file);
            });
            d.bgImageClear.addEventListener('click', () => {
                if (this.bgImageURL) URL.revokeObjectURL(this.bgImageURL);
                this.bgImageURL = null;
                this.bgImage = null;
                this.updateState({ bgType: 'gradient' });
            });
            d.bgImageBlur.addEventListener('input', e => this.updateState({ bgImageBlur: Number(e.target.value) }));
            d.noise.addEventListener('input', e => this.updateState({ noise: Number(e.target.value) }));

            // Layout
            d.ratioGrid.addEventListener('click', e => {
                const btn = e.target.closest('.shot-chip-btn');
                if (!btn) return;
                this.updateState({ ratio: btn.dataset.ratio, offsetX: 0, offsetY: 0 });
            });
            d.customW.addEventListener('change', e => this.updateState({ customW: Math.max(400, Math.min(4096, Number(e.target.value) || 1600)) }));
            d.customH.addEventListener('change', e => this.updateState({ customH: Math.max(400, Math.min(4096, Number(e.target.value) || 1000)) }));
            d.padding.addEventListener('input', e => this.updateState({ padding: Number(e.target.value) }));
            d.radius.addEventListener('input', e => this.updateState({ radius: Number(e.target.value) }));
            d.shadowStyleGrid?.addEventListener('click', e => {
                const btn = e.target.closest('.shot-shadow-card');
                if (!btn) return;
                const style = btn.dataset.shadow;
                if (!SHADOW_DEFAULTS[style]) return;
                const patch = {
                    shadowStyle: style,
                    shadowCustomBlur: null,
                    shadowCustomOffsetY: null,
                };
                if (style !== 'none' && this.state.shadow <= 0) {
                    patch.shadow = 45;
                }
                this.updateState(patch);
            });
            d.shadowTweakBtn?.addEventListener('click', () => {
                if (!d.shadowTweakPanel) return;
                const open = d.shadowTweakPanel.classList.toggle('hidden') === false;
                d.shadowTweakBtn.classList.toggle('active', open);
                d.shadowTweakBtn.setAttribute('aria-expanded', String(open));
            });
            d.shadow.addEventListener('input', e => this.updateState({ shadow: Number(e.target.value) }));
            d.shadowBlur?.addEventListener('input', e => this.updateState({ shadowCustomBlur: Number(e.target.value) }));
            d.shadowOffsetY?.addEventListener('input', e => this.updateState({ shadowCustomOffsetY: Number(e.target.value) }));
            d.inset.addEventListener('input', e => this.updateState({ inset: Number(e.target.value) }));
            d.insetColor.addEventListener('input', e => this.updateState({ insetColor: e.target.value }));
            d.alignGrid.addEventListener('click', e => {
                const cell = e.target.closest('.shot-align-cell');
                if (!cell) return;
                this.updateState({ alignX: Number(cell.dataset.ax), alignY: Number(cell.dataset.ay), offsetX: 0, offsetY: 0 });
            });
            d.scale.addEventListener('input', e => this.updateState({ scale: Number(e.target.value) }));

            // Screen media zoom / pan
            d.mediaZoom.addEventListener('input', e => this.updateState({ mediaZoom: Number(e.target.value) }));
            d.mediaPanX.addEventListener('input', e => this.updateState({ mediaPanX: Number(e.target.value) }));
            d.mediaPanY.addEventListener('input', e => this.updateState({ mediaPanY: Number(e.target.value) }));
            d.mediaResetBtn.addEventListener('click', () => this.updateState({ mediaZoom: 100, mediaPanX: 0, mediaPanY: 0 }));

            // 3D Tilt
            d.tiltPresets.addEventListener('click', e => {
                const btn = e.target.closest('button');
                if (!btn || !btn.dataset.tilt) return;
                const [ty, tx] = btn.dataset.tilt.split(',').map(Number);
                this.updateState({ tiltY: ty, tiltX: tx });
            });
            d.tiltY.addEventListener('input', e => this.updateState({ tiltY: Number(e.target.value) }));
            d.tiltX.addEventListener('input', e => this.updateState({ tiltX: Number(e.target.value) }));

            // Annotations
            bindSeg(d.annotToolSeg, 'atool', v => this.updateState({ annotTool: v }));
            d.annotSwatches.addEventListener('click', e => {
                const sw = e.target.closest('.shot-mini-swatch');
                if (!sw) return;
                this.updateState({ annotColor: sw.dataset.acolor });
            });
            d.annotColor.addEventListener('input', e => this.updateState({ annotColor: e.target.value }));
            d.annotBlurSize.addEventListener('input', e => this.updateState({ annotBlurSize: Number(e.target.value) }));
            d.annotUndo.addEventListener('click', () => {
                if (!this.annotations.length) return;
                this.annotations.pop();
                this.syncAllControls();
                this.scheduleRender();
            });
            d.annotClear.addEventListener('click', () => {
                if (!this.annotations.length) return;
                this.annotations = [];
                this.syncAllControls();
                this.scheduleRender();
                this.showNotification?.('已清除所有標註');
            });

            // Text & Watermark
            d.headerEnabled.addEventListener('change', e => this.updateState({ headerEnabled: e.target.checked }));
            d.headerTitle.addEventListener('input', e => this.updateState({ headerTitle: e.target.value }));
            d.headerSubtitle.addEventListener('input', e => this.updateState({ headerSubtitle: e.target.value }));
            bindSeg(d.headerAlignSeg, 'halign', v => this.updateState({ headerAlign: v }));
            bindSeg(d.headerThemeSeg, 'htheme', v => this.updateState({ headerTheme: v }));
            d.headerColor.addEventListener('input', e => this.updateState({ headerColor: e.target.value }));
            d.headerSize.addEventListener('input', e => this.updateState({ headerSize: Number(e.target.value) }));

            d.watermarkEnabled.addEventListener('change', e => this.updateState({ watermarkEnabled: e.target.checked }));
            d.watermarkText.addEventListener('input', e => this.updateState({ watermarkText: e.target.value }));
            bindSeg(d.watermarkPosSeg, 'wpos', v => this.updateState({ watermarkPos: v }));
            d.watermarkOpacity.addEventListener('input', e => this.updateState({ watermarkOpacity: Number(e.target.value) }));

            // Export
            bindSeg(d.exportFormatSeg, 'fmt', v => this.updateState({ exportFormat: v }));
            bindSeg(d.exportScaleSeg, 'scale', v => this.updateState({ exportScale: Number(v) }));
            d.copyBtn.addEventListener('click', () => this.copyToClipboard());
            d.downloadBtn.addEventListener('click', () => this.downloadExport());
            d.exportVideoBtn.addEventListener('click', () => this.toggleVideoExport());

            // Video controls
            d.videoPlayBtn.addEventListener('click', () => this.toggleVideoPlay());
            d.videoMuteBtn.addEventListener('click', () => {
                this.videoMuted = !this.videoMuted;
                if (this.sourceType === 'video' && this.sourceImage) {
                    this.sourceImage.muted = this.videoMuted;
                }
                this.syncVideoUI();
            });
            d.videoLoopBtn.addEventListener('click', () => {
                this.videoLoop = !this.videoLoop;
                if (this.sourceType === 'video' && this.sourceImage) {
                    this.sourceImage.loop = this.videoLoop;
                }
                this.syncVideoUI();
            });
            d.videoSeek.addEventListener('input', e => {
                if (this.sourceType !== 'video' || !this.sourceImage || !this.sourceImage.duration) return;
                const t = (Number(e.target.value) / 1000) * this.sourceImage.duration;
                this.sourceImage.currentTime = t;
                this.updateVideoTimeUI();
                this.scheduleRender();
            });

            window.addEventListener('beforeunload', () => this.cleanupObjectURLs());
        },

        cleanupObjectURLs() {
            this.stopVideoRecording(true);
            this.disposeVideoSource();
            if (this.bgImageURL) URL.revokeObjectURL(this.bgImageURL);
            this.customBezelURLs.forEach(url => URL.revokeObjectURL(url));
            this.customBezelURLs.clear();
        },

        getMediaSize(media) {
            if (!media) return { w: 1440, h: 920 };
            return {
                w: media.displayWidth || media.videoWidth || media.naturalWidth || media.width || 1440,
                h: media.displayHeight || media.videoHeight || media.naturalHeight || media.height || 920,
            };
        },

        disposeVideoSource() {
            if (this.videoRafId) {
                cancelAnimationFrame(this.videoRafId);
                this.videoRafId = null;
            }
            if (this.sourceType === 'video' && this.sourceImage) {
                try { this.sourceImage.pause(); this.sourceImage.src = ''; } catch {}
            }
            if (this.sourceVideoURL) {
                URL.revokeObjectURL(this.sourceVideoURL);
                this.sourceVideoURL = null;
            }
            if (this._fpsDetectHandle && this.sourceImage?.cancelVideoFrameCallback) {
                try { this.sourceImage.cancelVideoFrameCallback(this._fpsDetectHandle); } catch {}
            }
            this._fpsDetectHandle = null;
            this.detectedVideoFps = null;
            this.sourceVideoFile = null;
            this.videoPlaying = false;
        },

        syncVideoUI() {
            const d = this.dom;
            const isVideo = this.sourceType === 'video' && this.sourceImage;
            d.videoBar.classList.toggle('hidden', !isVideo);
            d.exportVideoBtn.classList.toggle('hidden', !isVideo);
            d.exportOptions?.classList.toggle('hidden', isVideo);
            if (!isVideo) {
                d.recordStatus.classList.add('hidden');
                return;
            }
            d.videoPlayBtn.innerHTML = this.videoPlaying
                ? '<i class="fas fa-pause" aria-hidden="true"></i>'
                : '<i class="fas fa-play" aria-hidden="true"></i>';
            d.videoMuteBtn.innerHTML = this.videoMuted
                ? '<i class="fas fa-volume-xmark" aria-hidden="true"></i>'
                : '<i class="fas fa-volume-high" aria-hidden="true"></i>';
            d.videoLoopBtn.classList.toggle('active', this.videoLoop);
            this.updateVideoTimeUI();
        },

        formatTime(sec) {
            if (!isFinite(sec) || sec < 0) return '0:00';
            const m = Math.floor(sec / 60);
            const s = Math.floor(sec % 60);
            return `${m}:${String(s).padStart(2, '0')}`;
        },

        updateVideoTimeUI() {
            if (this.sourceType !== 'video' || !this.sourceImage) return;
            const cur = this.sourceImage.currentTime || 0;
            const dur = this.sourceImage.duration || 0;
            this.dom.videoTime.textContent = `${this.formatTime(cur)} / ${this.formatTime(dur)}`;
            if (dur > 0) {
                this.dom.videoSeek.value = Math.round((cur / dur) * 1000);
            }
        },

        toggleVideoPlay() {
            if (this.sourceType !== 'video' || !this.sourceImage) return;
            if (this.sourceImage.paused) {
                this.sourceImage.play().then(() => {
                    this.videoPlaying = true;
                    this.syncVideoUI();
                    this.startVideoLoop();
                }).catch(() => {});
            } else {
                this.sourceImage.pause();
                this.videoPlaying = false;
                this.syncVideoUI();
            }
        },

        startVideoLoop() {
            if (this.videoRafId) cancelAnimationFrame(this.videoRafId);
            const tick = () => {
                if (this.sourceType !== 'video' || !this.sourceImage || this.sourceImage.paused) {
                    this.videoRafId = null;
                    return;
                }
                this.updateVideoTimeUI();
                this.renderPreview();
                this.videoRafId = requestAnimationFrame(tick);
            };
            this.videoRafId = requestAnimationFrame(tick);
        },

        handlePagePaste(event) {
            if (this.isExportLocked()) return;
            const mediaFile = Array.from(event.clipboardData?.items || [])
                .find(item => item.kind === 'file' && (item.type.startsWith('image/') || item.type.startsWith('video/')))
                ?.getAsFile();
            if (mediaFile) {
                event.preventDefault();
                this.loadSourceFile(mediaFile);
            }
        },

        async loadSourceFile(file) {
            if (this.isExportLocked()) {
                this.showNotification?.('影片匯出中，請先等待完成或取消匯出後再更換檔案。', 3000);
                return;
            }
            const isVideo = (file.type && file.type.startsWith('video/')) || /\.(mp4|mov|webm|m4v|ogv)$/i.test(file.name || '');
            const isImage = (file.type && file.type.startsWith('image/')) || /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(file.name || '');
            if (!isVideo && !isImage) {
                this.showNotification?.('請選擇有效的圖片或影片檔案（PNG / JPG / WebP / MP4 / MOV / WebM）！', 4000);
                return;
            }
            if (isVideo) {
                await this.loadVideoFile(file);
                return;
            }
            this.stopVideoRecording(true);
            this.disposeVideoSource();
            const url = URL.createObjectURL(file);
            const img = new Image();
            try {
                img.src = url;
                await img.decode();
                this.sourceImage = img;
                this.sourceType = 'image';
                this.sourceName = (file.name || 'screenshot').replace(/\.[^.]+$/, '');
                this.state.offsetX = 0;
                this.state.offsetY = 0;
                this.syncVideoUI();
                this.scheduleRender();
                this.showNotification?.('圖片已載入 ✓');
            } catch (err) {
                console.error('ShotTool 圖片載入失敗:', err);
                this.showNotification?.('圖片載入失敗，請換一張試試。', 4000);
            } finally {
                URL.revokeObjectURL(url);
            }
        },

        async loadVideoFile(file) {
            this.stopVideoRecording(true);
            this.disposeVideoSource();
            const url = URL.createObjectURL(file);
            const video = document.createElement('video');
            video.muted = this.videoMuted;
            video.loop = this.videoLoop;
            video.playsInline = true;
            video.preload = 'auto';
            video.src = url;
            try {
                await new Promise((resolve, reject) => {
                    const onLoaded = () => { cleanup(); resolve(); };
                    const onError = () => { cleanup(); reject(new Error('影片解碼失敗')); };
                    const cleanup = () => {
                        video.removeEventListener('loadeddata', onLoaded);
                        video.removeEventListener('error', onError);
                    };
                    video.addEventListener('loadeddata', onLoaded, { once: true });
                    video.addEventListener('error', onError, { once: true });
                });
                video.addEventListener('ended', () => {
                    if (!this.videoLoop) {
                        this.videoPlaying = false;
                        this.syncVideoUI();
                    }
                });
                video.addEventListener('seeked', () => {
                    this.updateVideoTimeUI();
                    this.scheduleRender();
                });

                this.sourceVideoURL = url;
                this.sourceVideoFile = file;
                this.sourceImage = video;
                this.sourceType = 'video';
                this.detectedVideoFps = null;
                this.sourceName = (file.name || 'recording').replace(/\.[^.]+$/, '');
                this.state.offsetX = 0;
                this.state.offsetY = 0;
                this.syncVideoUI();
                this.renderPreview();
                // Autoplay preview muted and automatically detect original video FPS
                video.play().then(() => {
                    this.videoPlaying = true;
                    this.syncVideoUI();
                    this.startVideoLoop();
                    this.detectSourceVideoFps(video);
                }).catch(() => {});
                this.showNotification?.(`影片已載入（${video.videoWidth}×${video.videoHeight}，${this.formatTime(video.duration)}）✓`);
            } catch (err) {
                URL.revokeObjectURL(url);
                console.error('ShotTool 影片載入失敗:', err);
                this.showNotification?.('影片無法播放（建議使用 H.264 MP4 或 WebM 格式）', 4500);
            }
        },

        async loadBgImageFile(file) {
            if (file.type && !file.type.startsWith('image/')) {
                this.showNotification?.('請選擇有效的背景圖片檔案！', 4000);
                return;
            }
            if (this.bgImageURL) URL.revokeObjectURL(this.bgImageURL);
            const url = URL.createObjectURL(file);
            const img = new Image();
            try {
                img.src = url;
                await img.decode();
                this.bgImageURL = url;
                this.bgImage = img;
                this.updateState({ bgType: 'image' });
                this.showNotification?.('背景圖片已套用 ✓');
            } catch (err) {
                URL.revokeObjectURL(url);
                this.showNotification?.('背景圖片載入失敗。', 4000);
            }
        },

        // ───────── IndexedDB Custom Official PNG Bezels ─────────
        initIndexedDB() {
            return new Promise(resolve => {
                if (!global.indexedDB) { resolve(); return; }
                const req = global.indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(IDB_STORE)) {
                        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
                    }
                };
                req.onsuccess = () => { this.db = req.result; resolve(); };
                req.onerror = () => resolve();
            });
        },

        async loadCustomBezels() {
            if (!this.db) { this.renderCustomBezelList(); return; }
            const records = await new Promise(resolve => {
                const tx = this.db.transaction(IDB_STORE, 'readonly');
                const req = tx.objectStore(IDB_STORE).getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            });
            this.customBezels = records.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            for (const rec of this.customBezels) {
                await this.decodeBezelRecord(rec);
            }
            if (this.state.customBezelId && !this.customBezels.some(b => b.id === this.state.customBezelId)) {
                this.state.customBezelId = this.customBezels[0]?.id || null;
            }
            this.renderCustomBezelList();
            this.syncAllControls();
            this.scheduleRender();
        },

        async decodeBezelRecord(rec) {
            if (this.customBezelImages.has(rec.id)) return;
            const url = URL.createObjectURL(rec.blob);
            const img = new Image();
            img.src = url;
            try {
                await img.decode();
                this.customBezelURLs.set(rec.id, url);
                this.customBezelImages.set(rec.id, img);
            } catch {
                URL.revokeObjectURL(url);
            }
        },

        async importCustomBezel(file) {
            if (!file.type.includes('png')) {
                this.showNotification?.('請上傳含透明螢幕區域的 PNG 外框檔案！', 4000);
                return;
            }
            const id = `bz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            const name = file.name.replace(/\.png$/i, '').slice(0, 48) || '自訂外框';
            const url = URL.createObjectURL(file);
            const img = new Image();
            try {
                img.src = url;
                await img.decode();
                const screenRect = this.detectTransparentScreenBounds(img);
                const rec = { id, name, blob: file, width: img.naturalWidth, height: img.naturalHeight, screenRect, createdAt: Date.now() };
                this.customBezelURLs.set(id, url);
                this.customBezelImages.set(id, img);
                this.customBezels.unshift(rec);
                if (this.db) {
                    const tx = this.db.transaction(IDB_STORE, 'readwrite');
                    tx.objectStore(IDB_STORE).put(rec);
                }
                this.renderCustomBezelList();
                this.updateState({
                    frameTab: 'custom',
                    customBezelId: id,
                    customScreenX: screenRect.x,
                    customScreenY: screenRect.y,
                    customScreenW: screenRect.w,
                    customScreenH: screenRect.h,
                    customScreenR: screenRect.r,
                });
                this.showNotification?.(`已匯入「${name}」並自動偵測螢幕區域 ✓`);
            } catch (err) {
                URL.revokeObjectURL(url);
                console.error(err);
                this.showNotification?.('PNG 外框匯入失敗', 4000);
            }
        },

        persistCustomBezelRect(id, rect) {
            const rec = this.customBezels.find(b => b.id === id);
            if (!rec) return;
            rec.screenRect = rect;
            if (!this.db) return;
            const tx = this.db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(rec);
        },

        deleteCustomBezel(id) {
            this.customBezels = this.customBezels.filter(b => b.id !== id);
            const url = this.customBezelURLs.get(id);
            if (url) URL.revokeObjectURL(url);
            this.customBezelURLs.delete(id);
            this.customBezelImages.delete(id);
            if (this.db) {
                const tx = this.db.transaction(IDB_STORE, 'readwrite');
                tx.objectStore(IDB_STORE).delete(id);
            }
            if (this.state.customBezelId === id) {
                this.state.customBezelId = this.customBezels[0]?.id || null;
            }
            this.renderCustomBezelList();
            this.syncAllControls();
            this.scheduleRender();
            this.showNotification?.('已刪除本機外框');
        },

        renderCustomBezelList() {
            const el = this.dom.customBezelList;
            if (!this.customBezels.length) {
                el.innerHTML = `<div class="shot-device-meta"><span>尚未匯入外框 PNG（儲存於瀏覽器本機）</span></div>`;
                return;
            }
            el.innerHTML = this.customBezels.map(b => {
                const active = b.id === this.state.customBezelId ? 'active' : '';
                const safeName = String(b.name).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
                return `
                    <div class="shot-bezel-item ${active}" data-id="${b.id}">
                        <i class="fas fa-mobile-screen" aria-hidden="true"></i>
                        <span class="shot-bezel-name" title="${safeName}">${safeName}</span>
                        <button type="button" class="shot-bezel-del" data-del="${b.id}" aria-label="刪除外框"><i class="fas fa-trash" aria-hidden="true"></i></button>
                    </div>
                `;
            }).join('');
            el.querySelectorAll('.shot-bezel-item').forEach(item => {
                item.addEventListener('click', e => {
                    const delBtn = e.target.closest('.shot-bezel-del');
                    if (delBtn) {
                        e.stopPropagation();
                        this.deleteCustomBezel(delBtn.dataset.del);
                        return;
                    }
                    const rec = this.customBezels.find(b => b.id === item.dataset.id);
                    if (!rec) return;
                    const r = rec.screenRect || { x: 0.05, y: 0.04, w: 0.9, h: 0.92, r: 0.08 };
                    this.updateState({
                        customBezelId: rec.id,
                        customScreenX: r.x,
                        customScreenY: r.y,
                        customScreenW: r.w,
                        customScreenH: r.h,
                        customScreenR: r.r,
                    });
                    this.renderCustomBezelList();
                });
            });
        },

        /**
         * Detect the largest interior transparent connected component in an official bezel PNG.
         */
        detectTransparentScreenBounds(img) {
            const natW = img.naturalWidth || img.width;
            const natH = img.naturalHeight || img.height;
            const maxDim = 420;
            const s = Math.min(1, maxDim / Math.max(natW, natH));
            const w = Math.max(16, Math.round(natW * s));
            const h = Math.max(16, Math.round(natH * s));
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, w, h);
            const data = ctx.getImageData(0, 0, w, h).data;
            const isTransparent = idx => data[idx * 4 + 3] < 24;

            // 1. Mark exterior transparent pixels connected to the canvas border
            const visited = new Uint8Array(w * h);
            const queue = new Int32Array(w * h);
            let qHead = 0, qTail = 0;
            const push = idx => {
                if (!visited[idx] && isTransparent(idx)) {
                    visited[idx] = 1;
                    queue[qTail++] = idx;
                }
            };
            for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
            for (let y = 0; y < h; y++) { push(y * w); push(y * w + (w - 1)); }
            while (qHead < qTail) {
                const idx = queue[qHead++];
                const x = idx % w;
                const y = (idx - x) / w;
                if (x > 0) push(idx - 1);
                if (x < w - 1) push(idx + 1);
                if (y > 0) push(idx - w);
                if (y < h - 1) push(idx + w);
            }

            // 2. Find largest interior transparent region
            let best = null;
            for (let i = 0; i < w * h; i++) {
                if (visited[i] || !isTransparent(i)) continue;
                let minX = w, minY = h, maxX = 0, maxY = 0, count = 0;
                qHead = 0; qTail = 0;
                visited[i] = 1;
                queue[qTail++] = i;
                while (qHead < qTail) {
                    const idx = queue[qHead++];
                    const x = idx % w;
                    const y = (idx - x) / w;
                    count++;
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                    if (x > 0 && !visited[idx - 1] && isTransparent(idx - 1)) { visited[idx - 1] = 1; queue[qTail++] = idx - 1; }
                    if (x < w - 1 && !visited[idx + 1] && isTransparent(idx + 1)) { visited[idx + 1] = 1; queue[qTail++] = idx + 1; }
                    if (y > 0 && !visited[idx - w] && isTransparent(idx - w)) { visited[idx - w] = 1; queue[qTail++] = idx - w; }
                    if (y < h - 1 && !visited[idx + w] && isTransparent(idx + w)) { visited[idx + w] = 1; queue[qTail++] = idx + w; }
                }
                if (!best || count > best.count) {
                    best = { minX, minY, maxX, maxY, count };
                }
            }

            if (!best || best.count < (w * h * 0.05)) {
                return { x: 0.05, y: 0.04, w: 0.9, h: 0.92, r: 0.06 };
            }
            const rw = (best.maxX - best.minX + 1);
            const rh = (best.maxY - best.minY + 1);
            // Expand slightly (~2px) to prevent white hairline seam under bezel
            const padX = Math.max(0, best.minX - 1.5);
            const padY = Math.max(0, best.minY - 1.5);
            const padW = Math.min(w - padX, rw + 3);
            const padH = Math.min(h - padY, rh + 3);
            return {
                x: Number((padX / w).toFixed(4)),
                y: Number((padY / h).toFixed(4)),
                w: Number((padW / w).toFixed(4)),
                h: Number((padH / h).toFixed(4)),
                r: 0.08,
            };
        },

        // ───────── Rendering Pipeline ─────────
        scheduleRender() {
            if (this.rafId) return;
            this.rafId = requestAnimationFrame(() => {
                this.rafId = null;
                this.renderPreview();
            });
        },

        getHeaderHeight(canvasW) {
            if (!this.state.headerEnabled) return 0;
            const hasTitle = Boolean(this.state.headerTitle.trim());
            const hasSub = Boolean(this.state.headerSubtitle.trim());
            if (!hasTitle && !hasSub) return 0;
            const base = Math.max(20, this.state.headerSize * (canvasW / 1200));
            return (hasTitle ? base * 1.4 : 0) + (hasSub ? base * 0.95 : 0) + base * 0.85;
        },

        computeCanvasSize() {
            const s = this.state;
            const { w: srcW, h: srcH } = this.getMediaSize(this.sourceImage);

            if (s.ratio === 'custom') {
                return { w: s.customW, h: s.customH };
            }
            if (s.ratio !== 'auto') {
                const preset = RATIOS.find(r => r.id === s.ratio);
                if (preset) return { w: preset.w, h: preset.h };
            }

            // Auto-fit around frame + padding + optional header
            const targetLong = 1440;
            let contentW = srcW;
            let contentH = srcH;
            if (s.frameTab === 'official') {
                const entry = this.getActiveOfficialEntry();
                if (entry) {
                    // Use generous high-res logical base so 4K/5K official Apple bezels stay razor sharp
                    const baseLong = 1440;
                    const ratio = Math.min(baseLong / entry.w, baseLong / entry.h);
                    contentW = entry.w * ratio;
                    contentH = entry.h * ratio;
                }
            } else if (s.frameTab === 'custom' && s.customBezelId) {
                const img = this.customBezelImages.get(s.customBezelId);
                if (img) {
                    const ratio = Math.min(1080 / img.naturalWidth, 1080 / img.naturalHeight);
                    contentW = img.naturalWidth * ratio;
                    contentH = img.naturalHeight * ratio;
                }
            } else {
                const fit = Math.min(targetLong / Math.max(contentW, contentH), 1.4);
                contentW = Math.round((contentW * fit) + s.inset * 2);
                contentH = Math.round((contentH * fit) + s.inset * 2 + this.getWindowChromeHeight(contentW));
            }
            const headerH = s.headerEnabled ? this.getHeaderHeight(contentW + s.padding * 2) : 0;
            return {
                w: Math.max(320, Math.round(contentW + s.padding * 2)),
                h: Math.max(320, Math.round(contentH + s.padding * 2 + headerH)),
            };
        },

        getWindowChromeHeight(frameW) {
            if (this.state.frameTab !== 'window') return 0;
            if (this.state.windowStyle === 'macos') return Math.max(34, Math.round(Math.min(52, frameW * 0.036)));
            if (this.state.windowStyle === 'glass') return Math.max(12, Math.round(Math.min(22, frameW * 0.016)));
            return 0;
        },

        renderPreview() {
            const hasMedia = Boolean(this.sourceImage);
            this.dom.viewport.classList.toggle('has-media', hasMedia);
            if (!hasMedia) {
                this.dom.sizeBadge.textContent = '尚未上傳';
                return;
            }
            const logical = this.computeCanvasSize();
            this.lastCanvasSize = logical;
            const maxPreview = 1600;
            const pScale = Math.min(1, maxPreview / Math.max(logical.w, logical.h));
            this.renderComposition(this.dom.canvas, logical.w, logical.h, pScale, false);
            const nativeScale = this.computeNativeExportScale(logical);
            const displayScale = this.sourceType === 'video' ? nativeScale : Math.max(this.state.exportScale, nativeScale);
            const expW = Math.round(logical.w * displayScale);
            const expH = Math.round(logical.h * displayScale);
            this.dom.sizeBadge.textContent = `${expW} × ${expH} px`;
        },

        renderComposition(canvas, logicalW, logicalH, scale, isOpaqueJpeg, preserveCanvasSize = false) {
            const s = this.state;
            let w, h, sx, sy;
            if (preserveCanvasSize && canvas.width > 0 && canvas.height > 0) {
                w = canvas.width;
                h = canvas.height;
                sx = w / logicalW;
                sy = h / logicalH;
            } else {
                w = Math.max(1, Math.round(logicalW * scale));
                h = Math.max(1, Math.round(logicalH * scale));
                if (canvas.width !== w) canvas.width = w;
                if (canvas.height !== h) canvas.height = h;
                sx = scale;
                sy = scale;
            }

            const ctx = canvas.getContext('2d');
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.clearRect(0, 0, w, h);
            ctx.scale(sx, sy);

            // 1. Background
            this.drawBackground(ctx, logicalW, logicalH, isOpaqueJpeg);

            // 2. Header text block
            const headerH = this.getHeaderHeight(logicalW);
            const areaX = s.padding;
            const areaY = s.padding + headerH;
            const areaW = Math.max(80, logicalW - s.padding * 2);
            const areaH = Math.max(80, logicalH - s.padding * 2 - headerH);

            // 3. Draw framed screenshot subject (with optional 3D perspective tilt)
            if (this.sourceImage) {
                const scaleFactor = Math.max(0.2, s.scale / 100);
                const drawSubjectFn = (targetCtx, suppressShadow) => {
                    this._suppressSubjectShadow = suppressShadow;
                    if (s.frameTab === 'official') {
                        this.drawOfficialBezelSubject(targetCtx, areaX, areaY, areaW, areaH, scaleFactor);
                    } else if (s.frameTab === 'custom' && s.customBezelId && this.customBezelImages.has(s.customBezelId)) {
                        this.drawCustomBezelSubject(targetCtx, areaX, areaY, areaW, areaH, scaleFactor);
                    } else {
                        this.drawWindowSubject(targetCtx, areaX, areaY, areaW, areaH, scaleFactor);
                    }
                    this._suppressSubjectShadow = false;
                };

                if (s.tiltX !== 0 || s.tiltY !== 0) {
                    this.drawTiltedSubject(ctx, logicalW, logicalH, sx, sy, drawSubjectFn);
                } else {
                    drawSubjectFn(ctx, false);
                }
            }

            // 4. Annotations (Mosaic Blur, Highlight Rect, Arrow)
            if (this.annotations.length || this.activeAnnotation) {
                this.drawAnnotations(ctx, logicalW, logicalH, sx, sy);
            }

            // 5. Header text overlay
            if (headerH > 0) this.drawHeader(ctx, logicalW, headerH);

            // 6. Corner watermark
            if (s.watermarkEnabled && s.watermarkText.trim()) {
                this.drawWatermark(ctx, logicalW, logicalH);
            }

            ctx.restore();
        },

        drawBackground(ctx, w, h, isOpaqueJpeg) {
            const s = this.state;
            if (s.bgType === 'transparent') {
                if (isOpaqueJpeg) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, w, h);
                }
                return;
            }

            if (s.bgType === 'solid') {
                ctx.fillStyle = s.bgSolidColor;
                ctx.fillRect(0, 0, w, h);
            } else if (s.bgType === 'customGradient') {
                const rad = (s.bgGradAngle - 90) * Math.PI / 180;
                const diag = Math.hypot(w, h) / 2;
                const cx = w / 2, cy = h / 2;
                const g = ctx.createLinearGradient(cx - Math.cos(rad) * diag, cy - Math.sin(rad) * diag, cx + Math.cos(rad) * diag, cy + Math.sin(rad) * diag);
                g.addColorStop(0, s.bgGradColor1);
                if (s.bgGradUse3) {
                    g.addColorStop(0.5, s.bgGradColor2);
                    g.addColorStop(1, s.bgGradColor3);
                } else {
                    g.addColorStop(1, s.bgGradColor2);
                }
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, w, h);
            } else if (s.bgType === 'image' && this.bgImage) {
                ctx.save();
                if (s.bgImageBlur > 0) {
                    ctx.filter = `blur(${s.bgImageBlur}px)`;
                }
                const pad = s.bgImageBlur * 2.2;
                this.drawImageCover(ctx, this.bgImage, -pad, -pad, w + pad * 2, h + pad * 2);
                ctx.restore();
            } else {
                const grad = GRADIENTS.find(g => g.id === s.bgGradientId) || GRADIENTS[0];
                const lg = ctx.createLinearGradient(0, 0, w, h);
                lg.addColorStop(0, grad.base[0]);
                lg.addColorStop(1, grad.base[1]);
                ctx.fillStyle = lg;
                ctx.fillRect(0, 0, w, h);
                (grad.meshes || []).forEach(([color, mx, my, mr]) => {
                    const rg = ctx.createRadialGradient(w * mx, h * my, 0, w * mx, h * my, Math.max(w, h) * mr);
                    rg.addColorStop(0, color);
                    rg.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = rg;
                    ctx.fillRect(0, 0, w, h);
                });
            }

            // Noise grain overlay
            if (s.noise > 0 && this.noiseTile) {
                ctx.save();
                ctx.globalAlpha = (s.noise / 100) * 0.22;
                ctx.globalCompositeOperation = 'overlay';
                const pattern = ctx.createPattern(this.noiseTile, 'repeat');
                ctx.fillStyle = pattern;
                ctx.fillRect(0, 0, w, h);
                ctx.restore();
            }
        },

        drawImageCover(ctx, img, x, y, w, h) {
            const { w: iw, h: ih } = this.getMediaSize(img);
            if (!iw || !ih) return;
            const s = Math.max(w / iw, h / ih);
            const dw = iw * s;
            const dh = ih * s;
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        },

        drawImageContain(ctx, img, x, y, w, h) {
            const { w: iw, h: ih } = this.getMediaSize(img);
            if (!iw || !ih) return;
            const s = Math.min(w / iw, h / ih);
            const dw = iw * s;
            const dh = ih * s;
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        },

        drawScreenMedia(ctx, img, sx, sy, sw, sh, fitMode, bgColor) {
            const { w: iw, h: ih } = this.getMediaSize(img);
            if (!iw || !ih) return;
            if (fitMode === 'contain' || this.state.mediaZoom < 100 || this.state.mediaPanX !== 0 || this.state.mediaPanY !== 0) {
                ctx.fillStyle = bgColor || '#0b0c10';
                ctx.fillRect(sx, sy, sw, sh);
            }
            const baseScale = fitMode === 'contain' ? Math.min(sw / iw, sh / ih) : Math.max(sw / iw, sh / ih);
            const zoom = Math.max(0.5, (this.state.mediaZoom || 100) / 100);
            const dw = iw * baseScale * zoom;
            const dh = ih * baseScale * zoom;
            const px = ((this.state.mediaPanX || 0) / 100) * sw;
            const py = ((this.state.mediaPanY || 0) / 100) * sh;
            ctx.drawImage(img, sx + (sw - dw) / 2 + px, sy + (sh - dh) / 2 + py, dw, dh);
        },

        drawTiltedSubject(ctx, logicalW, logicalH, scaleX, scaleY, drawSubjectFn) {
            const s = this.state;
            const off = document.createElement('canvas');
            off.width = Math.max(2, Math.round(logicalW * scaleX));
            off.height = Math.max(2, Math.round(logicalH * scaleY));
            const octx = off.getContext('2d');
            octx.imageSmoothingEnabled = true;
            octx.imageSmoothingQuality = 'high';
            octx.scale(scaleX, scaleY);
            drawSubjectFn(octx, true);

            const radY = (s.tiltY * Math.PI) / 180;
            const radX = (s.tiltX * Math.PI) / 180;
            const cosY = Math.cos(radY), sinY = Math.sin(radY);
            const cosX = Math.cos(radX), sinX = Math.sin(radX);
            const focal = Math.max(logicalW, logicalH) * 2.15;
            const cx = logicalW / 2;
            const cy = logicalH / 2;

            const project = (lx, ly) => {
                const px = lx - cx;
                const py = ly - cy;
                const x1 = px * cosY;
                const z1 = px * sinY;
                const y2 = py * cosX - z1 * sinX;
                const z2 = py * sinX + z1 * cosX;
                const persp = focal / Math.max(focal * 0.25, focal + z2);
                return { x: cx + x1 * persp, y: cy + y2 * persp };
            };

            const shadow = this.getShadowSpec();
            if (shadow) {
                const shCanvas = document.createElement('canvas');
                shCanvas.width = off.width;
                shCanvas.height = off.height;
                const sctx = shCanvas.getContext('2d');
                sctx.scale(scaleX, scaleY);
                this.drawPerspectiveMesh(sctx, off, logicalW, logicalH, project, 12);
                ctx.save();
                ctx.shadowColor = shadow.color;
                ctx.shadowBlur = shadow.blur;
                ctx.shadowOffsetX = -s.tiltY * 1.4;
                ctx.shadowOffsetY = shadow.offsetY + s.tiltX * 0.8;
                ctx.drawImage(shCanvas, 0, 0, logicalW, logicalH);
                ctx.restore();
                return;
            }

            this.drawPerspectiveMesh(ctx, off, logicalW, logicalH, project, 14);
        },

        drawPerspectiveMesh(ctx, srcCanvas, logicalW, logicalH, project, divs) {
            const sw = srcCanvas.width;
            const sh = srcCanvas.height;
            const drawTri = (u0, v0, u1, v1, u2, v2, d0, d1, d2) => {
                const denom = (u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1));
                if (Math.abs(denom) < 1e-6) return;
                const a = (d0.x * (v1 - v2) + d1.x * (v2 - v0) + d2.x * (v0 - v1)) / denom;
                const b = (d0.y * (v1 - v2) + d1.y * (v2 - v0) + d2.y * (v0 - v1)) / denom;
                const c = (d0.x * (u2 - u1) + d1.x * (u0 - u2) + d2.x * (u1 - u0)) / denom;
                const d = (d0.y * (u2 - u1) + d1.y * (u0 - u2) + d2.y * (u1 - u0)) / denom;
                const e = (d0.x * (u1 * v2 - u2 * v1) + d1.x * (u2 * v0 - u0 * v2) + d2.x * (u0 * v1 - u1 * v0)) / denom;
                const f = (d0.y * (u1 * v2 - u2 * v1) + d1.y * (u2 * v0 - u0 * v2) + d2.y * (u0 * v1 - u1 * v0)) / denom;

                const mx = (d0.x + d1.x + d2.x) / 3;
                const my = (d0.y + d1.y + d2.y) / 3;
                const expand = pt => {
                    const dx = pt.x - mx, dy = pt.y - my;
                    const len = Math.hypot(dx, dy) || 1;
                    return { x: pt.x + (dx / len) * 0.45, y: pt.y + (dy / len) * 0.45 };
                };
                const p0 = expand(d0), p1 = expand(d1), p2 = expand(d2);

                ctx.save();
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.closePath();
                ctx.clip();
                ctx.transform(a, b, c, d, e, f);
                ctx.drawImage(srcCanvas, 0, 0);
                ctx.restore();
            };

            const grid = [];
            for (let gy = 0; gy <= divs; gy++) {
                const row = [];
                const ly = (gy / divs) * logicalH;
                for (let gx = 0; gx <= divs; gx++) {
                    const lx = (gx / divs) * logicalW;
                    row.push(project(lx, ly));
                }
                grid.push(row);
            }
            for (let gy = 0; gy < divs; gy++) {
                const v0 = (gy / divs) * sh;
                const v1 = ((gy + 1) / divs) * sh;
                for (let gx = 0; gx < divs; gx++) {
                    const u0 = (gx / divs) * sw;
                    const u1 = ((gx + 1) / divs) * sw;
                    const p00 = grid[gy][gx];
                    const p10 = grid[gy][gx + 1];
                    const p01 = grid[gy + 1][gx];
                    const p11 = grid[gy + 1][gx + 1];
                    drawTri(u0, v0, u1, v0, u1, v1, p00, p10, p11);
                    drawTri(u0, v0, u1, v1, u0, v1, p00, p11, p01);
                }
            }
        },

        drawAnnotations(ctx, logicalW, logicalH, scaleX, scaleY) {
            const list = this.activeAnnotation ? [...this.annotations, this.activeAnnotation] : this.annotations;
            const canvas = ctx.canvas;
            const strokeBase = Math.max(3, Math.round(Math.min(logicalW, logicalH) * 0.0055));

            for (const a of list) {
                const x0 = a.x0 * logicalW;
                const y0 = a.y0 * logicalH;
                const x1 = a.x1 * logicalW;
                const y1 = a.y1 * logicalH;
                const rx = Math.min(x0, x1);
                const ry = Math.min(y0, y1);
                const rw = Math.abs(x1 - x0);
                const rh = Math.abs(y1 - y0);

                if (a.type === 'blur' && rw > 2 && rh > 2) {
                    const px = Math.max(0, Math.floor(rx * scaleX));
                    const py = Math.max(0, Math.floor(ry * scaleY));
                    const pw = Math.min(canvas.width - px, Math.ceil(rw * scaleX));
                    const ph = Math.min(canvas.height - py, Math.ceil(rh * scaleY));
                    if (pw > 1 && ph > 1) {
                        const block = Math.max(4, Math.round((a.blurSize || 14) * ((scaleX + scaleY) / 2)));
                        const tinyW = Math.max(2, Math.round(pw / block));
                        const tinyH = Math.max(2, Math.round(ph / block));
                        const tiny = document.createElement('canvas');
                        tiny.width = tinyW;
                        tiny.height = tinyH;
                        const tctx = tiny.getContext('2d');
                        tctx.imageSmoothingEnabled = true;
                        tctx.drawImage(canvas, px, py, pw, ph, 0, 0, tinyW, tinyH);

                        ctx.save();
                        ctx.beginPath();
                        ctx.roundRect(rx, ry, rw, rh, 8);
                        ctx.clip();
                        ctx.imageSmoothingEnabled = false;
                        ctx.drawImage(tiny, 0, 0, tinyW, tinyH, rx, ry, rw, rh);
                        ctx.restore();
                    }
                    if (a === this.activeAnnotation) {
                        ctx.save();
                        ctx.setLineDash([6, 4]);
                        ctx.lineWidth = 2;
                        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
                        ctx.strokeRect(rx, ry, rw, rh);
                        ctx.restore();
                    }
                } else if (a.type === 'rect' && rw > 2 && rh > 2) {
                    ctx.save();
                    ctx.shadowColor = 'rgba(0,0,0,0.35)';
                    ctx.shadowBlur = 10;
                    ctx.lineWidth = strokeBase;
                    ctx.strokeStyle = a.color || '#ff3b30';
                    ctx.beginPath();
                    ctx.roundRect(rx, ry, rw, rh, Math.min(12, rw / 4, rh / 4));
                    ctx.stroke();
                    ctx.restore();
                } else if (a.type === 'arrow' && Math.hypot(x1 - x0, y1 - y0) > 4) {
                    const angle = Math.atan2(y1 - y0, x1 - x0);
                    const headLen = Math.max(16, strokeBase * 4.2);
                    const lineEndX = x1 - Math.cos(angle) * (headLen * 0.65);
                    const lineEndY = y1 - Math.sin(angle) * (headLen * 0.65);

                    ctx.save();
                    ctx.shadowColor = 'rgba(0,0,0,0.38)';
                    ctx.shadowBlur = 10;
                    ctx.strokeStyle = a.color || '#ff3b30';
                    ctx.fillStyle = a.color || '#ff3b30';
                    ctx.lineWidth = strokeBase;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x0, y0);
                    ctx.lineTo(lineEndX, lineEndY);
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x1 - headLen * Math.cos(angle - Math.PI / 6), y1 - headLen * Math.sin(angle - Math.PI / 6));
                    ctx.lineTo(x1 - headLen * Math.cos(angle + Math.PI / 6), y1 - headLen * Math.sin(angle + Math.PI / 6));
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }
            }
        },

        getShadowSpec() {
            if (this._suppressSubjectShadow) return null;
            const s = this.state;
            const style = SHADOW_DEFAULTS[s.shadowStyle] ? s.shadowStyle : 'spread';
            if (style === 'none') return null;
            const strength = (s.shadow || 0) / 100;
            if (strength <= 0.01) return null;
            const blur = s.shadowCustomBlur ?? (style === 'spread' ? (24 + strength * 84) : (6 + strength * 18));
            const offsetY = s.shadowCustomOffsetY ?? (style === 'spread' ? (10 + strength * 32) : (2 + strength * 9));
            if (style === 'hug') {
                return {
                    style,
                    opacity: strength,
                    color: `rgba(0, 0, 0, ${(0.16 + strength * 0.46).toFixed(3)})`,
                    blur,
                    offsetX: 0,
                    offsetY,
                };
            }
            return {
                style: 'spread',
                opacity: strength,
                color: `rgba(0, 0, 0, ${(0.12 + strength * 0.40).toFixed(3)})`,
                blur,
                offsetX: 0,
                offsetY,
            };
        },

        drawWindowSubject(ctx, areaX, areaY, areaW, areaH, scaleFactor) {
            const s = this.state;
            const img = this.sourceImage;
            const { w: imgW, h: imgH } = this.getMediaSize(img);
            const isGlass = s.windowStyle === 'glass';
            const chromeTop = s.windowStyle === 'macos' ? this.getWindowChromeHeight(areaW) : 0;
            const glassPad = isGlass ? Math.max(12, Math.round(Math.min(22, areaW * 0.018))) : 0;

            const innerW = imgW + s.inset * 2;
            const innerH = imgH + s.inset * 2;
            const baseFit = Math.min(
                (areaW - glassPad * 2) / innerW,
                (areaH - chromeTop - glassPad * 2) / innerH
            );
            const drawImgW = imgW * baseFit * scaleFactor;
            const drawImgH = imgH * baseFit * scaleFactor;
            const drawInset = s.inset * baseFit * scaleFactor;

            const boxW = drawImgW + drawInset * 2 + glassPad * 2;
            const boxH = drawImgH + drawInset * 2 + chromeTop + glassPad * 2;

            const x = areaX + (areaW - boxW) * s.alignX + s.offsetX;
            const y = areaY + (areaH - boxH) * s.alignY + s.offsetY;
            const r = Math.min(s.radius, boxW / 2, boxH / 2);

            const shadow = this.getShadowSpec();
            if (shadow) {
                ctx.save();
                ctx.shadowColor = shadow.color;
                ctx.shadowBlur = shadow.blur;
                ctx.shadowOffsetX = shadow.offsetX;
                ctx.shadowOffsetY = shadow.offsetY;
                ctx.fillStyle = s.windowTheme === 'dark' ? '#1c1c1e' : '#ffffff';
                ctx.beginPath();
                ctx.roundRect(x, y, boxW, boxH, r);
                ctx.fill();
                ctx.restore();
            }

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x, y, boxW, boxH, r);
            ctx.clip();

            if (isGlass) {
                const isDark = s.windowTheme === 'dark';
                ctx.fillStyle = isDark ? 'rgba(22, 22, 26, 0.42)' : 'rgba(255, 255, 255, 0.34)';
                ctx.fillRect(x, y, boxW, boxH);
            } else if (chromeTop > 0) {
                const isDark = s.windowTheme === 'dark';
                ctx.fillStyle = isDark ? '#202124' : '#f4f4f6';
                ctx.fillRect(x, y, boxW, chromeTop);
                ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
                ctx.fillRect(x, y + chromeTop - 1, boxW, 1);

                // Traffic lights
                const dotR = Math.max(4.5, Math.min(7, chromeTop * 0.145));
                const dotY = y + chromeTop / 2;
                const dotStart = x + Math.max(16, chromeTop * 0.44);
                const dotGap = dotR * 3.1;
                ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
                    ctx.beginPath();
                    ctx.arc(dotStart + i * dotGap, dotY, dotR, 0, Math.PI * 2);
                    ctx.fillStyle = c;
                    ctx.fill();
                });
            }

            // Content area (inset + screenshot)
            const contentX = x + glassPad;
            const contentY = y + chromeTop + glassPad;
            const contentW = boxW - glassPad * 2;
            const contentH = boxH - chromeTop - glassPad * 2;
            const innerR = isGlass ? Math.max(6, r - glassPad * 0.65) : 0;

            ctx.save();
            if (isGlass) {
                ctx.beginPath();
                ctx.roundRect(contentX, contentY, contentW, contentH, innerR);
                ctx.clip();
            }
            if (drawInset > 0) {
                ctx.fillStyle = s.insetColor;
                ctx.fillRect(contentX, contentY, contentW, contentH);
            }
            ctx.drawImage(img, contentX + drawInset, contentY + drawInset, drawImgW, drawImgH);
            ctx.restore();
            ctx.restore();

            // Outer hairline specular stroke (especially crisp on Glass & Dark windows)
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x + 0.75, y + 0.75, boxW - 1.5, boxH - 1.5, r);
            if (isGlass) {
                ctx.lineWidth = 1.6;
                ctx.strokeStyle = s.windowTheme === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.68)';
            } else {
                ctx.lineWidth = 1;
                ctx.strokeStyle = s.windowTheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
            }
            ctx.stroke();
            ctx.restore();
        },

        drawCustomBezelSubject(ctx, areaX, areaY, areaW, areaH, scaleFactor) {
            const s = this.state;
            const bezelImg = this.customBezelImages.get(s.customBezelId);
            const fit = Math.min((areaW * scaleFactor) / bezelImg.naturalWidth, (areaH * scaleFactor) / bezelImg.naturalHeight);
            const bw = bezelImg.naturalWidth * fit;
            const bh = bezelImg.naturalHeight * fit;
            const x = areaX + (areaW - bw) * s.alignX + s.offsetX;
            const y = areaY + (areaH - bh) * s.alignY + s.offsetY;

            const sx = x + bw * s.customScreenX;
            const sy = y + bh * s.customScreenY;
            const sw = bw * s.customScreenW;
            const sh = bh * s.customScreenH;
            const sr = Math.min(sw, sh) * s.customScreenR;

            const shadow = this.getShadowSpec();
            if (shadow) {
                ctx.save();
                ctx.shadowColor = shadow.color;
                ctx.shadowBlur = shadow.blur;
                ctx.shadowOffsetX = shadow.offsetX;
                ctx.shadowOffsetY = shadow.offsetY;
                ctx.drawImage(bezelImg, x, y, bw, bh);
                ctx.restore();
            }

            // Draw screenshot underneath bezel inside detected screen rect
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(sx, sy, sw, sh, sr);
            ctx.clip();
            this.drawScreenMedia(ctx, this.sourceImage, sx, sy, sw, sh, s.officialFit, s.officialScreenBg);
            ctx.restore();

            // Draw official PNG bezel frame on top
            ctx.drawImage(bezelImg, x, y, bw, bh);
        },

        drawHeader(ctx, w, headerH) {
            const s = this.state;
            const title = s.headerTitle.trim();
            const sub = s.headerSubtitle.trim();
            const base = Math.max(20, s.headerSize * (w / 1200));
            const color = s.headerTheme === 'dark' ? '#1d1d1f' : (s.headerTheme === 'custom' ? s.headerColor : '#ffffff');
            const subColor = s.headerTheme === 'dark' ? 'rgba(29,29,31,0.68)' : (s.headerTheme === 'custom' ? s.headerColor : 'rgba(255,255,255,0.78)');
            const x = s.headerAlign === 'left' ? s.padding : w / 2;
            const maxW = w - s.padding * 2;

            ctx.save();
            ctx.textAlign = s.headerAlign;
            ctx.textBaseline = 'top';
            let y = s.padding + Math.max(0, (headerH - ((title ? base * 1.3 : 0) + (sub ? base * 0.85 : 0))) * 0.52);

            if (title) {
                ctx.fillStyle = color;
                ctx.font = `700 ${Math.round(base)}px -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif`;
                ctx.fillText(title, x, y, maxW);
                y += base * 1.32;
            }
            if (sub) {
                ctx.globalAlpha = s.headerTheme === 'custom' ? 0.78 : 1;
                ctx.fillStyle = subColor;
                ctx.font = `500 ${Math.round(base * 0.54)}px -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif`;
                ctx.fillText(sub, x, y, maxW);
            }
            ctx.restore();
        },

        drawWatermark(ctx, w, h) {
            const s = this.state;
            const text = s.watermarkText.trim();
            const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.022));
            const margin = Math.max(18, Math.round(fontSize * 1.3));
            const pos = s.watermarkPos;
            const x = (pos === 'tl' || pos === 'bl') ? margin : w - margin;
            const y = (pos === 'tl' || pos === 'tr') ? margin : h - margin;

            ctx.save();
            ctx.globalAlpha = s.watermarkOpacity / 100;
            ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif`;
            ctx.textAlign = (pos === 'tl' || pos === 'bl') ? 'left' : 'right';
            ctx.textBaseline = (pos === 'tl' || pos === 'tr') ? 'top' : 'bottom';
            ctx.shadowColor = 'rgba(0,0,0,0.35)';
            ctx.shadowBlur = 8;
            ctx.fillStyle = (s.bgType === 'solid' && this.isLightHex(s.bgSolidColor)) ? '#1d1d1f' : '#ffffff';
            ctx.fillText(text, x, y);
            ctx.restore();
        },

        isLightHex(hex) {
            const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
            if (!m) return false;
            const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
            return (0.299 * r + 0.587 * g + 0.114 * b) > 165;
        },

        // ───────── Export & Clipboard ─────────
        async ensureOfficialReady() {
            if (this.state.frameTab !== 'official') return;
            const entry = this.getActiveOfficialEntry();
            if (!entry) return;
            const loadOne = relSrc => {
                if (!relSrc || this.officialBezelImages.has(relSrc)) return Promise.resolve();
                return new Promise(resolve => {
                    const img = new Image();
                    img.decoding = 'async';
                    img.src = this.encodeBezelUrl(relSrc);
                    img.onload = () => { this.officialBezelImages.set(relSrc, img); resolve(); };
                    img.onerror = () => resolve();
                });
            };
            await Promise.all([loadOne(entry.src), loadOne(entry.foreSrc)]);
        },

        computeNativeExportScale(logical) {
            if (!this.sourceImage || !logical) return 1;
            const s = this.state;
            const { w: srcW, h: srcH } = this.getMediaSize(this.sourceImage);
            if (!srcW || !srcH) return 1;
            const headerH = this.getHeaderHeight(logical.w);
            const areaW = Math.max(80, logical.w - s.padding * 2);
            const areaH = Math.max(80, logical.h - s.padding * 2 - headerH);
            const scaleFactor = Math.max(0.2, s.scale / 100);
            let drawnMediaScale = 1;

            if (s.frameTab === 'official') {
                const entry = this.getActiveOfficialEntry();
                if (entry) {
                    const fit = Math.min((areaW * scaleFactor) / entry.w, (areaH * scaleFactor) / entry.h);
                    const sw = entry.w * fit * entry.sw;
                    const sh = entry.h * fit * entry.sh;
                    const baseScale = s.officialFit === 'contain' ? Math.min(sw / srcW, sh / srcH) : Math.max(sw / srcW, sh / srcH);
                    drawnMediaScale = baseScale * Math.max(0.5, (s.mediaZoom || 100) / 100);
                }
            } else if (s.frameTab === 'custom' && s.customBezelId) {
                const img = this.customBezelImages.get(s.customBezelId);
                if (img && img.naturalWidth && img.naturalHeight) {
                    const fit = Math.min((areaW * scaleFactor) / img.naturalWidth, (areaH * scaleFactor) / img.naturalHeight);
                    const sw = img.naturalWidth * fit * s.customScreenW;
                    const sh = img.naturalHeight * fit * s.customScreenH;
                    const baseScale = s.officialFit === 'contain' ? Math.min(sw / srcW, sh / srcH) : Math.max(sw / srcW, sh / srcH);
                    drawnMediaScale = baseScale * Math.max(0.5, (s.mediaZoom || 100) / 100);
                }
            } else {
                const isGlass = s.windowStyle === 'glass';
                const chromeTop = s.windowStyle === 'macos' ? this.getWindowChromeHeight(areaW) : 0;
                const glassPad = isGlass ? Math.max(12, Math.round(Math.min(22, areaW * 0.018))) : 0;
                const innerW = srcW + s.inset * 2;
                const innerH = srcH + s.inset * 2;
                const baseFit = Math.min(
                    (areaW - glassPad * 2) / innerW,
                    (areaH - chromeTop - glassPad * 2) / innerH
                );
                drawnMediaScale = baseFit * scaleFactor;
            }
            if (!isFinite(drawnMediaScale) || drawnMediaScale <= 0) return 1;
            return Math.max(1, 1 / drawnMediaScale);
        },

        computeVideoBitrate(width, height, fps) {
            const raw = Math.round(width * height * Math.max(12, fps) * 0.18);
            return Math.max(8_000_000, Math.min(45_000_000, raw));
        },

        async resolveVideoExportSpec(logical, fps) {
            const desiredScale = Math.max(1, this.computeNativeExportScale(logical));
            const maxLong = Math.max(logical.w, logical.h);
            const caps = [4096, 3840, 2560, 1920, 1280];
            const candidates = [];
            const pushCap = scale => {
                const clamped = Math.min(scale, 4096 / maxLong);
                let width = Math.max(2, Math.round(logical.w * clamped));
                let height = Math.max(2, Math.round(logical.h * clamped));
                if (width % 2) width += 1;
                if (height % 2) height += 1;
                if (!candidates.some(c => c.width === width && c.height === height)) {
                    candidates.push({ recScale: clamped, width, height });
                }
            };
            pushCap(desiredScale);
            for (const cap of caps) {
                if (maxLong * desiredScale > cap) {
                    pushCap(cap / maxLong);
                }
            }
            for (const cand of candidates) {
                const bitrate = this.computeVideoBitrate(cand.width, cand.height, fps);
                const videoConfig = await this.pickH264Config(cand.width, cand.height, fps, bitrate);
                if (videoConfig) {
                    return { ...cand, bitrate, videoConfig, downscaled: cand.recScale < desiredScale - 0.05 };
                }
            }
            return null;
        },

        async renderExportBlob(mime, quality, scaleOverride) {
            await this.ensureOfficialReady();
            const logical = this.computeCanvasSize();
            const nativeScale = this.computeNativeExportScale(logical);
            const targetScale = scaleOverride ? scaleOverride : Math.max(this.state.exportScale, nativeScale);
            const off = document.createElement('canvas');
            const isJpeg = mime === 'image/jpeg';

            // Clamp extreme resolutions (> ~16M px) to avoid Safari/WebKit toBlob returning null
            const maxArea = 16000000;
            const rawArea = (logical.w * targetScale) * (logical.h * targetScale);
            const safeScale = rawArea > maxArea ? Math.sqrt(maxArea / (logical.w * logical.h)) : targetScale;
            this.renderComposition(off, logical.w, logical.h, safeScale, isJpeg);

            const blob = await new Promise((resolve, reject) => {
                try {
                    off.toBlob(b => resolve(b), mime, quality);
                } catch (err) {
                    reject(err);
                }
            });
            if (blob) {
                return { blob, downscaled: safeScale < targetScale - 0.05 };
            }
            // Fallback: try PNG at safer scale if requested format (e.g. WebP) failed
            if (mime !== 'image/png') {
                return this.renderExportBlob('image/png', 1, Math.min(safeScale, 1.5));
            }
            throw new Error('CANVAS_EXPORT_EMPTY');
        },

        describeExportError(err) {
            const msg = String(err?.message || err?.name || '');
            if (window.location.protocol === 'file:' || msg.includes('SecurityError') || msg.includes('Tainted')) {
                return '匯出受限：請透過網站網址或本機 HTTP 伺服器開啟頁面，直接用 file:// 開啟會觸發瀏覽器安全性封鎖。';
            }
            if (msg.includes('CANVAS_EXPORT_EMPTY')) {
                return '匯出失敗：畫布解析度超出瀏覽器上限，請嘗試切換為 1x 或 2x 後再下載。';
            }
            return `匯出失敗（${msg || '未知錯誤'}），請切換 1x/2x 或 PNG 重試。`;
        },

        async copyToClipboard() {
            if (!this.sourceImage) {
                this.showNotification?.('請先上傳圖片或影片！');
                return;
            }
            try {
                // Pass a Promise to ClipboardItem synchronously so Safari preserves user activation
                const blobPromise = this.renderExportBlob('image/png', 1).then(r => r.blob);
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
                this.showNotification?.('已複製高解析圖片到剪貼簿 ✓');
            } catch (err) {
                console.error('ShotTool 複製失敗:', err);
                try {
                    const { blob } = await this.renderExportBlob('image/png', 1);
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                    this.showNotification?.('已複製高解析圖片到剪貼簿 ✓');
                } catch (err2) {
                    console.error('ShotTool 複製重試失敗:', err2);
                    this.showNotification?.(this.describeExportError(err2), 5500);
                }
            }
        },

        async downloadExport() {
            if (!this.sourceImage) {
                this.showNotification?.('請先上傳圖片或影片！');
                return;
            }
            const fmt = this.state.exportFormat;
            const mime = fmt === 'jpeg' ? 'image/jpeg' : (fmt === 'webp' ? 'image/webp' : 'image/png');
            const ext = fmt === 'jpeg' ? 'jpg' : fmt;
            const quality = fmt === 'png' ? 1 : 0.92;
            try {
                const { blob, downscaled } = await this.renderExportBlob(mime, quality);
                const actualExt = blob.type === 'image/png' ? 'png' : ext;
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${this.sourceName}-shot-${this.state.exportScale}x.${actualExt}`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1500);
                if (fmt === 'jpeg' && this.state.bgType === 'transparent') {
                    this.showNotification?.('JPG 不支援透明背景，已自動鋪白底下載');
                } else if (downscaled) {
                    this.showNotification?.(`已自動調整至瀏覽器支援的最高解析度並下載 ${actualExt.toUpperCase()} ✓`, 4500);
                } else {
                    this.showNotification?.(`已下載 ${actualExt.toUpperCase()}（${this.state.exportScale}x）✓`);
                }
            } catch (err) {
                console.error('ShotTool 下載失敗:', err);
                this.showNotification?.(this.describeExportError(err), 5500);
            }
        },

        // ───────── Video Export (MediaRecorder + captureStream) ─────────
        pickVideoMimeType() {
            if (typeof MediaRecorder === 'undefined') return null;
            const candidates = [
                { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
                { mime: 'video/mp4', ext: 'mp4' },
                { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
                { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
                { mime: 'video/webm;codecs=vp9', ext: 'webm' },
                { mime: 'video/webm', ext: 'webm' },
            ];
            return candidates.find(c => {
                try { return MediaRecorder.isTypeSupported(c.mime); } catch { return false; }
            }) || null;
        },

        toggleVideoExport() {
            if (this.isWebCodecsExporting) {
                this._cancelWebCodecs = true;
                return;
            }
            if (this.isRecording) {
                this.stopVideoRecording(false);
                return;
            }
            if (typeof global.VideoEncoder === 'function' && typeof global.Mp4Muxer !== 'undefined') {
                this.exportVideoWebCodecs().catch(err => {
                    console.warn('WebCodecs export failed, falling back to MediaRecorder:', err);
                    this.showNotification?.('WebCodecs 編碼不支援此設定，自動改用 MediaRecorder 錄製…', 3500);
                    this.startVideoRecording();
                });
            } else {
                this.startVideoRecording();
            }
        },

        async pickH264Config(width, height, fps, bitrate) {
            const profiles = [
                'avc1.64003c', // High Profile Level 6.0 (4K60+ / high res)
                'avc1.640034', // High Profile Level 5.2 (4K60)
                'avc1.640033', // High Profile Level 5.1 (4K30)
                'avc1.64002a', // High Profile Level 4.2 (1080p60)
                'avc1.4d0032', // Main Profile Level 5.0
                'avc1.4d002a', // Main Profile Level 4.2
                'avc1.42003e', // Baseline Level 6.2
                'avc1.420028', // Baseline Level 4.0
                'avc1.42001f', // Baseline Level 3.1
            ];
            for (const codec of profiles) {
                try {
                    const res = await global.VideoEncoder.isConfigSupported({
                        codec,
                        width,
                        height,
                        bitrate,
                        framerate: fps,
                        avc: { format: 'avc' },
                        hardwareAcceleration: 'prefer-hardware',
                    });
                    if (res.supported) return res.config;
                } catch {}
                try {
                    const res = await global.VideoEncoder.isConfigSupported({
                        codec,
                        width,
                        height,
                        bitrate,
                        framerate: fps,
                        avc: { format: 'avc' },
                    });
                    if (res.supported) return res.config;
                } catch {}
            }
            return null;
        },

        async decodeAudioTo48kStereo(file) {
            if (!file || typeof AudioContext === 'undefined' || typeof OfflineAudioContext === 'undefined') return null;
            try {
                const buf = await file.arrayBuffer();
                const tmpCtx = new (global.AudioContext || global.webkitAudioContext)();
                let decoded;
                try {
                    decoded = await tmpCtx.decodeAudioData(buf);
                } finally {
                    tmpCtx.close?.();
                }
                if (!decoded || decoded.numberOfChannels === 0 || decoded.duration <= 0) return null;
                const sampleRate = 48000;
                const channels = Math.min(2, decoded.numberOfChannels);
                const offCtx = new OfflineAudioContext(channels, Math.ceil(decoded.duration * sampleRate), sampleRate);
                const src = offCtx.createBufferSource();
                src.buffer = decoded;
                src.connect(offCtx.destination);
                src.start(0);
                return await offCtx.startRendering();
            } catch {
                return null;
            }
        },

        async seekVideoTo(video, timeSec) {
            const target = Math.max(0, Math.min(timeSec, Math.max(0, (video.duration || 0) - 0.001)));
            if (Math.abs(video.currentTime - target) < 0.002 && video.readyState >= 2) return;
            await new Promise(resolve => {
                let done = false;
                const finish = () => {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    video.removeEventListener('seeked', finish);
                    resolve();
                };
                const timer = setTimeout(finish, 400);
                video.addEventListener('seeked', finish, { once: true });
                video.currentTime = target;
            });
        },

        snapFps(rawFps) {
            if (!isFinite(rawFps) || rawFps <= 0) return 30;
            const standards = [24, 25, 30, 50, 60, 90, 120];
            for (const std of standards) {
                if (Math.abs(rawFps - std) / std <= 0.04) return std;
            }
            return Math.max(12, Math.min(120, Math.round(rawFps)));
        },

        detectSourceVideoFps(video) {
            if (!video || typeof video.requestVideoFrameCallback !== 'function') return;
            if (this._fpsDetectHandle) {
                try { video.cancelVideoFrameCallback(this._fpsDetectHandle); } catch {}
                this._fpsDetectHandle = null;
            }
            const deltas = [];
            let lastMediaTime = null;
            let lastPresented = null;
            const onFrame = (_now, meta) => {
                if (this.sourceImage !== video || this.sourceType !== 'video') return;
                if (lastMediaTime !== null && lastPresented !== null) {
                    const dt = meta.mediaTime - lastMediaTime;
                    const df = meta.presentedFrames - lastPresented;
                    if (dt > 0.002 && df > 0) {
                        deltas.push(dt / df);
                    }
                }
                lastMediaTime = meta.mediaTime;
                lastPresented = meta.presentedFrames;
                if (deltas.length >= 16) {
                    deltas.sort((a, b) => a - b);
                    const median = deltas[Math.floor(deltas.length / 2)];
                    this.detectedVideoFps = this.snapFps(1 / median);
                    this._fpsDetectHandle = null;
                    return;
                }
                this._fpsDetectHandle = video.requestVideoFrameCallback(onFrame);
            };
            this._fpsDetectHandle = video.requestVideoFrameCallback(onFrame);
        },

        async resolveExportFps(video) {
            if (this.detectedVideoFps) return this.detectedVideoFps;
            if (!video || typeof video.requestVideoFrameCallback !== 'function') return 30;
            // Quick probe by playing briefly if not yet detected
            return new Promise(resolve => {
                const deltas = [];
                let lastTime = null;
                let lastFrames = null;
                let finished = false;
                let handle = null;
                const done = fps => {
                    if (finished) return;
                    finished = true;
                    clearTimeout(timer);
                    if (handle) { try { video.cancelVideoFrameCallback(handle); } catch {} }
                    const val = fps || 30;
                    this.detectedVideoFps = val;
                    resolve(val);
                };
                const timer = setTimeout(() => {
                    if (deltas.length >= 2) {
                        deltas.sort((a, b) => a - b);
                        done(this.snapFps(1 / deltas[Math.floor(deltas.length / 2)]));
                    } else {
                        done(30);
                    }
                }, 900);
                const onFrame = (_now, meta) => {
                    if (finished) return;
                    if (lastTime !== null && lastFrames !== null) {
                        const dt = meta.mediaTime - lastTime;
                        const df = meta.presentedFrames - lastFrames;
                        if (dt > 0.002 && df > 0) deltas.push(dt / df);
                    }
                    lastTime = meta.mediaTime;
                    lastFrames = meta.presentedFrames;
                    if (deltas.length >= 10) {
                        deltas.sort((a, b) => a - b);
                        done(this.snapFps(1 / deltas[Math.floor(deltas.length / 2)]));
                        return;
                    }
                    handle = video.requestVideoFrameCallback(onFrame);
                };
                video.play().then(() => {
                    handle = video.requestVideoFrameCallback(onFrame);
                }).catch(() => done(30));
            });
        },

        isExportLocked() {
            return Boolean(this.isWebCodecsExporting || this.isRecording);
        },

        setExportLock(locked) {
            const panel = this.dom.panel;
            if (!panel) return;
            panel.classList.toggle('is-exporting', locked);
            const selectors = [
                '.shot-inspector',
                '.shot-video-bar',
                '.shot-toolbar-left',
                '#shotResetAllBtn',
                '#shotCanvasViewport',
                '.shot-export-options',
                '#shotCopyBtn',
                '#shotDownloadBtn',
            ];
            selectors.forEach(sel => {
                const el = panel.querySelector(sel);
                if (!el) return;
                if (locked) {
                    el.setAttribute('inert', '');
                    el.setAttribute('aria-disabled', 'true');
                } else {
                    el.removeAttribute('inert');
                    el.removeAttribute('aria-disabled');
                }
            });
            if (locked && document.activeElement && panel.contains(document.activeElement) && document.activeElement !== this.dom.exportVideoBtn) {
                document.activeElement.blur();
            }
        },

        // ───────── Export Performance: Static Layer Cache (A) ─────────
        buildVideoLayerCache(logicalW, logicalH, width, height) {
            const s = this.state;
            // For 3D perspective tilt, fall back to full renderComposition per frame
            if (s.tiltX !== 0 || s.tiltY !== 0) return null;
            const scaleX = width / logicalW;
            const scaleY = height / logicalH;
            const hasAnnotations = this.annotations.length > 0;
            const headerH = this.getHeaderHeight(logicalW);
            const areaX = s.padding;
            const areaY = s.padding + headerH;
            const areaW = Math.max(80, logicalW - s.padding * 2);
            const areaH = Math.max(80, logicalH - s.padding * 2 - headerH);
            const scaleFactor = Math.max(0.2, s.scale / 100);
            const shadow = this.getShadowSpec();

            const makeCanvas = () => {
                const c = document.createElement('canvas');
                c.width = width;
                c.height = height;
                return c;
            };
            const bgCanvas = makeCanvas();
            const bctx = bgCanvas.getContext('2d');
            bctx.imageSmoothingEnabled = true;
            bctx.imageSmoothingQuality = 'high';
            bctx.scale(scaleX, scaleY);
            this.drawBackground(bctx, logicalW, logicalH, false);

            const fgCanvas = makeCanvas();
            const fctx = fgCanvas.getContext('2d');
            fctx.imageSmoothingEnabled = true;
            fctx.imageSmoothingQuality = 'high';
            fctx.scale(scaleX, scaleY);

            let slot = null;

            if (s.frameTab === 'official') {
                const entry = this.getActiveOfficialEntry();
                if (!entry) return null;
                const { base: bezelImg, fore: foreImg } = this.ensureOfficialImageLoaded(entry);
                const needsFore = Boolean(entry.foreSrc);
                if (!bezelImg || (needsFore && !foreImg)) return null;
                const fit = Math.min((areaW * scaleFactor) / entry.w, (areaH * scaleFactor) / entry.h);
                const bw = entry.w * fit;
                const bh = entry.h * fit;
                const x = areaX + (areaW - bw) * s.alignX + s.offsetX;
                const y = areaY + (areaH - bh) * s.alignY + s.offsetY;
                const sx = x + bw * entry.sx;
                const sy = y + bh * entry.sy;
                const sw = bw * entry.sw;
                const sh = bh * entry.sh;
                const minScreen = Math.min(sw, sh);
                const sr = Array.isArray(entry.r) ? entry.r.map(v => minScreen * v) : minScreen * (entry.r || 0);
                const fx = entry.fx != null ? x + bw * entry.fx : sx;
                const fy = entry.fy != null ? y + bh * entry.fy : sy;
                const fw = entry.fw != null ? bw * entry.fw : sw;
                const fh = entry.fh != null ? bh * entry.fh : sh;

                if (entry.foreSrc && entry.cropW && entry.cropH) {
                    const minSide = Math.min(bw, bh);
                    const br = Array.isArray(entry.bodyRadii)
                        ? entry.bodyRadii.map(v => minSide * v)
                        : minSide * (entry.bodyR || 0.04);
                    if (shadow) {
                        bctx.save();
                        bctx.shadowColor = shadow.color;
                        bctx.shadowBlur = shadow.blur;
                        bctx.shadowOffsetX = shadow.offsetX;
                        bctx.shadowOffsetY = shadow.offsetY;
                        bctx.fillStyle = '#0a0b0e';
                        bctx.beginPath();
                        bctx.roundRect(x, y, bw, bh, br);
                        bctx.fill();
                        bctx.restore();
                    }
                    bctx.save();
                    bctx.beginPath();
                    bctx.roundRect(x, y, bw, bh, br);
                    bctx.clip();
                    bctx.drawImage(bezelImg, entry.cropX, entry.cropY, entry.cropW, entry.cropH, x, y, bw, bh);
                    bctx.restore();

                    if (foreImg) {
                        fctx.save();
                        fctx.beginPath();
                        fctx.roundRect(x, y, bw, bh, br);
                        fctx.clip();
                        fctx.drawImage(foreImg, fx, fy, fw, fh);
                        fctx.restore();
                    }
                    slot = { mode: 'screen', clipX: x, clipY: y, clipW: bw, clipH: bh, clipR: br, sx, sy, sw, sh };
                } else {
                    if (shadow) {
                        bctx.save();
                        bctx.shadowColor = shadow.color;
                        bctx.shadowBlur = shadow.blur;
                        bctx.shadowOffsetX = shadow.offsetX;
                        bctx.shadowOffsetY = shadow.offsetY;
                        bctx.drawImage(bezelImg, x, y, bw, bh);
                        bctx.restore();
                    }
                    fctx.drawImage(bezelImg, x, y, bw, bh);
                    if (foreImg) {
                        fctx.drawImage(foreImg, fx, fy, fw, fh);
                    }
                    slot = { mode: 'screen', clipX: sx, clipY: sy, clipW: sw, clipH: sh, clipR: sr, sx, sy, sw, sh };
                }
            } else if (s.frameTab === 'custom' && s.customBezelId && this.customBezelImages.has(s.customBezelId)) {
                const bezelImg = this.customBezelImages.get(s.customBezelId);
                const fit = Math.min((areaW * scaleFactor) / bezelImg.naturalWidth, (areaH * scaleFactor) / bezelImg.naturalHeight);
                const bw = bezelImg.naturalWidth * fit;
                const bh = bezelImg.naturalHeight * fit;
                const x = areaX + (areaW - bw) * s.alignX + s.offsetX;
                const y = areaY + (areaH - bh) * s.alignY + s.offsetY;
                const sx = x + bw * s.customScreenX;
                const sy = y + bh * s.customScreenY;
                const sw = bw * s.customScreenW;
                const sh = bh * s.customScreenH;
                const sr = Math.min(sw, sh) * s.customScreenR;

                if (shadow) {
                    bctx.save();
                    bctx.shadowColor = shadow.color;
                    bctx.shadowBlur = shadow.blur;
                    bctx.shadowOffsetX = shadow.offsetX;
                    bctx.shadowOffsetY = shadow.offsetY;
                    bctx.drawImage(bezelImg, x, y, bw, bh);
                    bctx.restore();
                }
                fctx.drawImage(bezelImg, x, y, bw, bh);
                slot = { mode: 'screen', clipX: sx, clipY: sy, clipW: sw, clipH: sh, clipR: sr, sx, sy, sw, sh };
            } else {
                // Window style ('none' | 'macos' | 'glass')
                const { w: imgW, h: imgH } = this.getMediaSize(this.sourceImage);
                const isGlass = s.windowStyle === 'glass';
                const chromeTop = s.windowStyle === 'macos' ? this.getWindowChromeHeight(areaW) : 0;
                const glassPad = isGlass ? Math.max(12, Math.round(Math.min(22, areaW * 0.018))) : 0;
                const innerW = imgW + s.inset * 2;
                const innerH = imgH + s.inset * 2;
                const baseFit = Math.min((areaW - glassPad * 2) / innerW, (areaH - chromeTop - glassPad * 2) / innerH);
                const drawImgW = imgW * baseFit * scaleFactor;
                const drawImgH = imgH * baseFit * scaleFactor;
                const drawInset = s.inset * baseFit * scaleFactor;
                const boxW = drawImgW + drawInset * 2 + glassPad * 2;
                const boxH = drawImgH + drawInset * 2 + chromeTop + glassPad * 2;
                const x = areaX + (areaW - boxW) * s.alignX + s.offsetX;
                const y = areaY + (areaH - boxH) * s.alignY + s.offsetY;
                const r = Math.min(s.radius, boxW / 2, boxH / 2);

                if (shadow) {
                    bctx.save();
                    bctx.shadowColor = shadow.color;
                    bctx.shadowBlur = shadow.blur;
                    bctx.shadowOffsetX = shadow.offsetX;
                    bctx.shadowOffsetY = shadow.offsetY;
                    bctx.fillStyle = s.windowTheme === 'dark' ? '#1c1c1e' : '#ffffff';
                    bctx.beginPath();
                    bctx.roundRect(x, y, boxW, boxH, r);
                    bctx.fill();
                    bctx.restore();
                }

                bctx.save();
                bctx.beginPath();
                bctx.roundRect(x, y, boxW, boxH, r);
                bctx.clip();
                if (isGlass) {
                    const isDark = s.windowTheme === 'dark';
                    bctx.fillStyle = isDark ? 'rgba(22, 22, 26, 0.42)' : 'rgba(255, 255, 255, 0.34)';
                    bctx.fillRect(x, y, boxW, boxH);
                } else if (chromeTop > 0) {
                    const isDark = s.windowTheme === 'dark';
                    bctx.fillStyle = isDark ? '#202124' : '#f4f4f6';
                    bctx.fillRect(x, y, boxW, chromeTop);
                    bctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
                    bctx.fillRect(x, y + chromeTop - 1, boxW, 1);
                    const dotR = Math.max(4.5, Math.min(7, chromeTop * 0.145));
                    const dotY = y + chromeTop / 2;
                    const dotStart = x + Math.max(16, chromeTop * 0.44);
                    const dotGap = dotR * 3.1;
                    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
                        bctx.beginPath();
                        bctx.arc(dotStart + i * dotGap, dotY, dotR, 0, Math.PI * 2);
                        bctx.fillStyle = c;
                        bctx.fill();
                    });
                }
                const contentX = x + glassPad;
                const contentY = y + chromeTop + glassPad;
                const contentW = boxW - glassPad * 2;
                const contentH = boxH - chromeTop - glassPad * 2;
                const innerR = isGlass ? Math.max(6, r - glassPad * 0.65) : 0;
                if (drawInset > 0) {
                    bctx.save();
                    if (isGlass) {
                        bctx.beginPath();
                        bctx.roundRect(contentX, contentY, contentW, contentH, innerR);
                        bctx.clip();
                    }
                    bctx.fillStyle = s.insetColor;
                    bctx.fillRect(contentX, contentY, contentW, contentH);
                    bctx.restore();
                }
                bctx.restore();

                // Hairline specular stroke on fgCanvas
                fctx.save();
                fctx.beginPath();
                fctx.roundRect(x + 0.75, y + 0.75, boxW - 1.5, boxH - 1.5, r);
                if (isGlass) {
                    fctx.lineWidth = 1.6;
                    fctx.strokeStyle = s.windowTheme === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.68)';
                } else {
                    fctx.lineWidth = 1;
                    fctx.strokeStyle = s.windowTheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
                }
                fctx.stroke();
                fctx.restore();

                slot = {
                    mode: 'window',
                    outerClip: { x, y, w: boxW, h: boxH, r },
                    innerClip: isGlass ? { x: contentX, y: contentY, w: contentW, h: contentH, r: innerR } : null,
                    dx: contentX + drawInset,
                    dy: contentY + drawInset,
                    dw: drawImgW,
                    dh: drawImgH,
                };
            }

            // Bake Header & Watermark onto fgCanvas when no annotations sit underneath them
            let overlayCanvas = null;
            const hasOverlay = headerH > 0 || (s.watermarkEnabled && s.watermarkText.trim());
            if (hasOverlay) {
                const targetCtx = hasAnnotations ? (() => {
                    overlayCanvas = makeCanvas();
                    const octx = overlayCanvas.getContext('2d');
                    octx.scale(scaleX, scaleY);
                    return octx;
                })() : fctx;
                if (headerH > 0) this.drawHeader(targetCtx, logicalW, headerH);
                if (s.watermarkEnabled && s.watermarkText.trim()) this.drawWatermark(targetCtx, logicalW, logicalH);
            }

            return { bgCanvas, fgCanvas, overlayCanvas, slot, logicalW, logicalH, scaleX, scaleY, isTransparent: s.bgType === 'transparent', hasAnnotations };
        },

        drawCachedVideoFrame(recCanvas, mediaSource, cache) {
            const ctx = recCanvas.getContext('2d');
            if (cache.isTransparent) ctx.clearRect(0, 0, recCanvas.width, recCanvas.height);
            ctx.drawImage(cache.bgCanvas, 0, 0);

            const slot = cache.slot;
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.scale(cache.scaleX, cache.scaleY);
            if (slot.mode === 'screen') {
                ctx.beginPath();
                ctx.roundRect(slot.clipX, slot.clipY, slot.clipW, slot.clipH, slot.clipR);
                ctx.clip();
                this.drawScreenMedia(ctx, mediaSource, slot.sx, slot.sy, slot.sw, slot.sh, this.state.officialFit, this.state.officialScreenBg);
            } else {
                ctx.beginPath();
                ctx.roundRect(slot.outerClip.x, slot.outerClip.y, slot.outerClip.w, slot.outerClip.h, slot.outerClip.r);
                ctx.clip();
                if (slot.innerClip) {
                    ctx.beginPath();
                    ctx.roundRect(slot.innerClip.x, slot.innerClip.y, slot.innerClip.w, slot.innerClip.h, slot.innerClip.r);
                    ctx.clip();
                }
                ctx.drawImage(mediaSource, slot.dx, slot.dy, slot.dw, slot.dh);
            }
            ctx.restore();

            ctx.drawImage(cache.fgCanvas, 0, 0);

            if (cache.hasAnnotations) {
                ctx.save();
                ctx.scale(cache.scaleX, cache.scaleY);
                this.drawAnnotations(ctx, cache.logicalW, cache.logicalH, cache.scaleX, cache.scaleY);
                ctx.restore();
                if (cache.overlayCanvas) ctx.drawImage(cache.overlayCanvas, 0, 0);
            }
        },

        // ───────── Export Performance: MP4Box + VideoDecoder Sequential Demux (C) ─────────
        isIdentityRotationMatrix(matrix) {
            if (!Array.isArray(matrix) || matrix.length < 5) return true;
            // Fixed-point 16.16 identity has a=65536 (1<<16), b=0, c=0, d=65536
            const a = matrix[0], b = matrix[1], c = matrix[3], d = matrix[4];
            if (Math.abs(b) > 100 || Math.abs(c) > 100) return false;
            if (a < 0 || d < 0) return false;
            return true;
        },

        extractMP4BoxDescription(mp4file, trackId) {
            try {
                const trak = mp4file.getTrackById(trackId);
                const entries = trak?.mdia?.minf?.stbl?.stsd?.entries || [];
                for (const entry of entries) {
                    const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
                    if (box) {
                        const stream = new global.MP4Box.DataStream(undefined, 0, global.MP4Box.DataStream.BIG_ENDIAN);
                        box.write(stream);
                        return new Uint8Array(stream.buffer.slice(8, stream.position));
                    }
                }
            } catch {}
            return null;
        },

        async demuxVideoWithMP4Box(file, expectedW, expectedH) {
            if (!file || typeof global.MP4Box === 'undefined' || typeof global.VideoDecoder !== 'function') return null;
            const buf = await file.arrayBuffer();
            buf.fileStart = 0;

            return new Promise(resolve => {
                let settled = false;
                const finish = res => { if (!settled) { settled = true; resolve(res); } };
                const timer = setTimeout(() => finish(null), 5000);

                let mp4file;
                try {
                    mp4file = global.MP4Box.createFile();
                } catch {
                    clearTimeout(timer);
                    finish(null);
                    return;
                }

                let track = null;
                let decoderConfig = null;
                const samples = [];
                let expectedCount = 0;

                mp4file.onError = () => { clearTimeout(timer); finish(null); };
                mp4file.onReady = async info => {
                    try {
                        track = info.videoTracks?.[0];
                        if (!track || !track.video || !track.nb_samples) {
                            clearTimeout(timer);
                            return finish(null);
                        }
                        if (!this.isIdentityRotationMatrix(track.matrix)) {
                            // Rotated container metadata (e.g. portrait iPhone MOV): let <video> handle orientation accurately
                            clearTimeout(timer);
                            return finish(null);
                        }
                        const description = this.extractMP4BoxDescription(mp4file, track.id);
                        const cfg = {
                            codec: track.codec,
                            codedWidth: track.video.width,
                            codedHeight: track.video.height,
                        };
                        if (description) cfg.description = description;
                        const sup = await global.VideoDecoder.isConfigSupported(cfg);
                        if (!sup.supported) {
                            clearTimeout(timer);
                            return finish(null);
                        }
                        // Ensure coded dimensions match displayed orientation from <video>
                        if (expectedW && expectedH && (Math.abs(track.video.width - expectedW) > 16 || Math.abs(track.video.height - expectedH) > 16)) {
                            clearTimeout(timer);
                            return finish(null);
                        }
                        decoderConfig = sup.config || cfg;
                        expectedCount = track.nb_samples;
                        mp4file.setExtractionOptions(track.id, null, { nbSamples: expectedCount });
                        mp4file.start();
                        mp4file.flush();
                        // If file delivers fewer samples than nb_samples, finish cleanly after a short grace tick
                        setTimeout(() => {
                            if (!settled) {
                                clearTimeout(timer);
                                finish(samples.length > 0 ? { track, decoderConfig, samples } : null);
                            }
                        }, 300);
                    } catch {
                        clearTimeout(timer);
                        finish(null);
                    }
                };
                mp4file.onSamples = (_id, _user, batch) => {
                    for (const s of batch) samples.push(s);
                    if (samples.length >= expectedCount) {
                        clearTimeout(timer);
                        finish({ track, decoderConfig, samples });
                    }
                };

                try {
                    mp4file.appendBuffer(buf);
                    mp4file.flush();
                } catch {
                    clearTimeout(timer);
                    finish(null);
                }
            });
        },

        async exportVideoWebCodecs() {
            if (this.sourceType !== 'video' || !this.sourceImage) return;
            await this.ensureOfficialReady();

            const video = this.sourceImage;
            const duration = video.duration;
            if (!isFinite(duration) || duration <= 0) {
                throw new Error('Invalid video duration');
            }

            const logical = this.computeCanvasSize();
            const fps = await this.resolveExportFps(video);
            const spec = await this.resolveVideoExportSpec(logical, fps);
            if (!spec) throw new Error('No supported H.264 encoder config');
            const { recScale, width, height, videoConfig } = spec;

            const wasPlaying = !video.paused;
            const origTime = video.currentTime;
            const origLoop = video.loop;
            video.pause();
            video.loop = false;
            this.videoPlaying = false;

            const d = this.dom;
            this.isWebCodecsExporting = true;
            this._cancelWebCodecs = false;
            this.setExportLock(true);
            d.exportVideoBtn.classList.add('is-recording');
            d.exportVideoBtn.innerHTML = '<i class="fas fa-stop" aria-hidden="true"></i><span>取消匯出</span>';
            d.recordStatus.classList.remove('hidden');
            d.recordBar.style.width = '0%';
            d.recordText.textContent = '準備極速匯出 MP4…';

            // Kick off audio decode concurrently with demux & video encoding (always keeps original audio even when muted)
            const audioPromise = (typeof global.AudioEncoder === 'function' && this.sourceVideoFile)
                ? this.decodeAudioTo48kStereo(this.sourceVideoFile).then(async candidate => {
                    if (!candidate) return null;
                    const ac = { codec: 'mp4a.40.2', sampleRate: candidate.sampleRate, numberOfChannels: candidate.numberOfChannels, bitrate: 192000 };
                    try {
                        const sup = await global.AudioEncoder.isConfigSupported(ac);
                        return sup.supported ? { audioBuffer: candidate, audioConfig: ac } : null;
                    } catch {
                        return null;
                    }
                }).catch(() => null)
                : Promise.resolve(null);

            let videoEncoder = null;
            let audioEncoder = null;
            let videoDecoder = null;
            let lastUiUpdate = 0;
            const updateProgress = (pct, label, force = false) => {
                const now = performance.now();
                if (!force && now - lastUiUpdate < 100) return;
                lastUiUpdate = now;
                d.recordBar.style.width = `${pct}%`;
                d.recordText.textContent = label;
            };

            try {
                const tStart = performance.now();
                const recCanvas = document.createElement('canvas');
                recCanvas.width = width;
                recCanvas.height = height;

                // Optimization A: pre-render static background, noise, shadow, bezel/chrome once
                const layerCache = this.buildVideoLayerCache(logical.w, logical.h, width, height);
                const renderFrame = media => {
                    if (layerCache) {
                        this.drawCachedVideoFrame(recCanvas, media, layerCache);
                    } else {
                        this.renderComposition(recCanvas, logical.w, logical.h, recScale, false, true);
                    }
                };

                // Optimization C: try MP4Box + VideoDecoder sequential decode (avoids slow seekVideoTo)
                const demuxed = await this.demuxVideoWithMP4Box(this.sourceVideoFile, video.videoWidth, video.videoHeight);
                const audioRes = await audioPromise;
                const audioBuffer = audioRes?.audioBuffer || null;
                const audioConfig = audioRes?.audioConfig || null;

                const createMuxer = () => {
                    const opts = {
                        target: new global.Mp4Muxer.ArrayBufferTarget(),
                        video: { codec: 'avc', width, height },
                        fastStart: 'in-memory',
                        firstTimestampBehavior: 'offset',
                    };
                    if (audioBuffer && audioConfig) {
                        opts.audio = {
                            codec: 'aac',
                            sampleRate: audioBuffer.sampleRate,
                            numberOfChannels: audioBuffer.numberOfChannels,
                        };
                    }
                    return new global.Mp4Muxer.Muxer(opts);
                };

                const hasAudio = Boolean(audioBuffer && audioConfig);
                const firstKeyIdx = demuxed?.samples?.length ? demuxed.samples.findIndex(s => s.is_sync) : -1;
                const canTryFast = Boolean(demuxed && firstKeyIdx >= 0 && layerCache);
                let muxer = null;
                let encoderError = null;
                let usedFastDecoder = false;

                if (canTryFast) {
                    const fastMuxer = createMuxer();
                    muxer = fastMuxer;
                    videoEncoder = new global.VideoEncoder({
                        output: (chunk, meta) => fastMuxer.addVideoChunk(chunk, meta),
                        error: e => { encoderError = e; },
                    });
                    videoEncoder.configure(videoConfig);

                    const { decoderConfig, samples } = demuxed;
                    const totalFrames = samples.length - firstKeyIdx;
                    const keyEvery = Math.max(1, Math.round(fps * 2));
                    let encodedCount = 0;
                    let decoderError = null;
                    let baseTs = null;
                    let lastOutTs = -1;

                    try {
                        videoDecoder = new global.VideoDecoder({
                            output: decodedFrame => {
                                if (this._cancelWebCodecs || encoderError || decoderError) {
                                    decodedFrame.close();
                                    return;
                                }
                                try {
                                    renderFrame(decodedFrame);
                                    if (baseTs === null) baseTs = decodedFrame.timestamp;
                                    const rawOutTs = Math.max(0, decodedFrame.timestamp - baseTs);
                                    const outTs = rawOutTs <= lastOutTs ? lastOutTs + 1 : rawOutTs;
                                    lastOutTs = outTs;
                                    const outFrame = new global.VideoFrame(recCanvas, {
                                        timestamp: outTs,
                                        duration: decodedFrame.duration ?? Math.round(1_000_000 / fps),
                                    });
                                    videoEncoder.encode(outFrame, { keyFrame: encodedCount % keyEvery === 0 });
                                    outFrame.close();
                                    encodedCount += 1;
                                    const pct = Math.min(99, Math.round((encodedCount / totalFrames) * (hasAudio ? 92 : 100)));
                                    updateProgress(pct, `極速匯出 MP4… ${pct}%（${encodedCount}/${totalFrames}）`);
                                } catch (err) {
                                    decoderError = err;
                                } finally {
                                    decodedFrame.close();
                                }
                            },
                            error: e => { decoderError = e; },
                        });
                        videoDecoder.configure(decoderConfig);

                        for (let i = firstKeyIdx; i < samples.length; i++) {
                            if (this._cancelWebCodecs) break;
                            if (encoderError) throw encoderError;
                            if (decoderError) throw decoderError;

                            const s = samples[i];
                            const ts = s.timescale > 0 ? Math.round((s.cts * 1_000_000) / s.timescale) : Math.round(((i - firstKeyIdx) / fps) * 1_000_000);
                            const dur = s.timescale > 0 ? Math.round((s.duration * 1_000_000) / s.timescale) : Math.round(1_000_000 / fps);
                            const chunk = new global.EncodedVideoChunk({
                                type: s.is_sync ? 'key' : 'delta',
                                timestamp: ts,
                                duration: dur,
                                data: s.data,
                            });
                            videoDecoder.decode(chunk);

                            // Optimization B: deeper queue (24 encode / 16 decode) keeps GPU busy
                            while (!this._cancelWebCodecs && !encoderError && !decoderError && (videoDecoder.decodeQueueSize > 16 || videoEncoder.encodeQueueSize > 24)) {
                                await new Promise(r => setTimeout(r, 1));
                            }
                        }

                        if (!this._cancelWebCodecs && !decoderError && !encoderError) {
                            await videoDecoder.flush();
                        }
                        if (encoderError) throw encoderError;
                        if (decoderError) throw decoderError;
                        if (!this._cancelWebCodecs && encodedCount === 0) {
                            throw new Error('VideoDecoder produced 0 frames');
                        }
                        usedFastDecoder = true;
                    } catch (fastErr) {
                        // Only abort WebCodecs if the encoder itself failed; otherwise fall back to <video> seek loop within WebCodecs
                        if (encoderError || this._cancelWebCodecs) throw (encoderError || fastErr);
                        console.warn('VideoDecoder fast path failed, falling back to <video> seek loop:', fastErr);
                        try { videoDecoder?.close(); } catch {}
                        try { videoEncoder?.close(); } catch {}
                        videoDecoder = null;
                        videoEncoder = null;
                        muxer = null;
                        encoderError = null;
                        updateProgress(0, '解碼相容模式，改用逐幀匯出 MP4…', true);
                    }
                }

                if (!usedFastDecoder && !this._cancelWebCodecs) {
                    const seekMuxer = createMuxer();
                    muxer = seekMuxer;
                    videoEncoder = new global.VideoEncoder({
                        output: (chunk, meta) => seekMuxer.addVideoChunk(chunk, meta),
                        error: e => { encoderError = e; },
                    });
                    videoEncoder.configure(videoConfig);

                    // Fallback: cached WebCodecs seek loop (still benefits from Optimization A + B!)
                    const totalFrames = Math.max(1, Math.round(duration * fps));
                    const frameDurationUs = Math.round(1_000_000 / fps);
                    const keyEvery = Math.max(1, Math.round(fps * 2));

                    for (let i = 0; i < totalFrames; i++) {
                        if (this._cancelWebCodecs) break;
                        if (encoderError) throw encoderError;

                        const t = i / fps;
                        await this.seekVideoTo(video, t);
                        renderFrame(video);

                        const frame = new global.VideoFrame(recCanvas, {
                            timestamp: Math.round(t * 1_000_000),
                            duration: frameDurationUs,
                        });
                        videoEncoder.encode(frame, { keyFrame: i % keyEvery === 0 });
                        frame.close();

                        while (!this._cancelWebCodecs && !encoderError && videoEncoder.encodeQueueSize > 24) {
                            await new Promise(r => setTimeout(r, 1));
                        }

                        const pct = Math.min(99, Math.round(((i + 1) / totalFrames) * (hasAudio ? 92 : 100)));
                        updateProgress(pct, `WebCodecs 逐幀匯出 MP4… ${pct}%（${i + 1}/${totalFrames}）`);
                    }
                }

                if (!this._cancelWebCodecs && hasAudio && muxer) {
                    const audioMuxer = muxer;
                    let audioError = null;
                    audioEncoder = new global.AudioEncoder({
                        output: (chunk, meta) => audioMuxer.addAudioChunk(chunk, meta),
                        error: e => { audioError = e; console.warn('AudioEncoder error:', e); },
                    });
                    audioEncoder.configure(audioConfig);
                    updateProgress(95, '編碼音軌中… 95%', true);
                    const sr = audioBuffer.sampleRate;
                    const ch = audioBuffer.numberOfChannels;
                    const totalSamples = audioBuffer.length;
                    const chunkFrames = 1024;
                    const channelsData = [];
                    for (let c = 0; c < ch; c++) channelsData.push(audioBuffer.getChannelData(c));
                    for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
                        if (this._cancelWebCodecs || audioError) break;
                        const frames = Math.min(chunkFrames, totalSamples - offset);
                        const planar = new Float32Array(frames * ch);
                        for (let c = 0; c < ch; c++) {
                            planar.set(channelsData[c].subarray(offset, offset + frames), c * frames);
                        }
                        const ad = new global.AudioData({
                            format: 'f32-planar',
                            sampleRate: sr,
                            numberOfFrames: frames,
                            numberOfChannels: ch,
                            timestamp: Math.round((offset / sr) * 1_000_000),
                            data: planar,
                        });
                        audioEncoder.encode(ad);
                        ad.close();
                        while (!this._cancelWebCodecs && !audioError && audioEncoder.encodeQueueSize > 32) {
                            await new Promise(r => setTimeout(r, 1));
                        }
                    }
                    if (!this._cancelWebCodecs && !audioError) {
                        try {
                            await audioEncoder.flush();
                        } catch (err) {
                            console.warn('AudioEncoder flush error:', err);
                        }
                    }
                }

                if (!this._cancelWebCodecs && videoEncoder) {
                    await videoEncoder.flush();
                    if (encoderError) throw encoderError;
                }

                if (!this._cancelWebCodecs && muxer) {
                    muxer.finalize();
                    const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${this.sourceName}-shot-${fps}fps.mp4`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 2500);
                    const elapsed = ((performance.now() - tStart) / 1000).toFixed(1);
                    const modeNote = usedFastDecoder ? '・極速解碼' : '';
                    const audioNote = audioEncoder ? '・含原音軌' : '';
                    const capNote = spec.downscaled ? '・已受硬體上限調整' : '';
                    this.showNotification?.(`MP4 匯出完成（${width}×${height}・${fps}fps${modeNote}${audioNote}${capNote}・耗時 ${elapsed}s）✓`, 4500);
                } else {
                    this.showNotification?.('已取消 MP4 匯出');
                }
            } finally {
                try { videoDecoder?.close(); } catch {}
                try { videoEncoder?.close(); } catch {}
                try { audioEncoder?.close(); } catch {}
                this.isWebCodecsExporting = false;
                this._cancelWebCodecs = false;
                this.setExportLock(false);
                d.exportVideoBtn.classList.remove('is-recording');
                d.exportVideoBtn.innerHTML = '<i class="fas fa-film" aria-hidden="true"></i><span>匯出影片</span>';
                d.recordStatus.classList.add('hidden');
                video.loop = origLoop;
                video.currentTime = origTime;
                if (wasPlaying) {
                    video.play().then(() => { this.videoPlaying = true; this.syncVideoUI(); this.startVideoLoop(); }).catch(() => {});
                } else {
                    this.syncVideoUI();
                    this.scheduleRender();
                }
            }
        },

        async startVideoRecording() {
            if (this.sourceType !== 'video' || !this.sourceImage) return;
            const picked = this.pickVideoMimeType();
            if (!picked || !HTMLCanvasElement.prototype.captureStream) {
                this.showNotification?.('此瀏覽器不支援影片錄製匯出，請使用最新版 Chrome、Edge 或 Safari。', 4500);
                return;
            }
            await this.ensureOfficialReady();

            const video = this.sourceImage;
            const logical = this.computeCanvasSize();
            const nativeScale = this.computeNativeExportScale(logical);
            const maxRecSide = 3840;
            const recScale = Math.min(nativeScale, maxRecSide / Math.max(logical.w, logical.h));
            const recCanvas = document.createElement('canvas');
            recCanvas.width = Math.max(2, Math.round(logical.w * recScale));
            recCanvas.height = Math.max(2, Math.round(logical.h * recScale));
            // H.264 / VP9 prefer even dimensions
            if (recCanvas.width % 2) recCanvas.width += 1;
            if (recCanvas.height % 2) recCanvas.height += 1;
            this.recordCanvas = recCanvas;

            const fps = await this.resolveExportFps(video);
            const stream = recCanvas.captureStream(fps);
            // Always preserve original audio even when preview is muted (route decoded audio silently)
            let recAudioCtx = null;
            let recAudioSrc = null;
            if (this.sourceVideoFile && typeof AudioContext !== 'undefined') {
                const decodedAudio = await this.decodeAudioTo48kStereo(this.sourceVideoFile);
                if (decodedAudio) {
                    try {
                        recAudioCtx = new (global.AudioContext || global.webkitAudioContext)({ sampleRate: decodedAudio.sampleRate });
                        const dest = recAudioCtx.createMediaStreamDestination();
                        recAudioSrc = recAudioCtx.createBufferSource();
                        recAudioSrc.buffer = decodedAudio;
                        recAudioSrc.connect(dest);
                        dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
                    } catch {
                        recAudioCtx?.close?.();
                        recAudioCtx = null;
                        recAudioSrc = null;
                    }
                }
            }
            if (!recAudioSrc && !video.muted && typeof video.captureStream === 'function') {
                try {
                    const vStream = video.captureStream();
                    vStream.getAudioTracks().forEach(t => stream.addTrack(t));
                } catch {}
            }

            let recorder;
            try {
                recorder = new MediaRecorder(stream, {
                    mimeType: picked.mime,
                    videoBitsPerSecond: this.computeVideoBitrate(recCanvas.width, recCanvas.height, fps),
                });
            } catch (err) {
                recAudioCtx?.close?.();
                this.showNotification?.(this.describeExportError(err), 5000);
                return;
            }

            this.recordChunks = [];
            this.mediaRecorder = recorder;
            this.isRecording = true;
            this.setExportLock(true);

            const d = this.dom;
            d.exportVideoBtn.classList.add('is-recording');
            d.exportVideoBtn.innerHTML = '<i class="fas fa-stop" aria-hidden="true"></i><span>停止並儲存</span>';
            d.recordStatus.classList.remove('hidden');
            d.recordBar.style.width = '0%';
            d.recordText.textContent = `錄製影片中… 0%`;

            recorder.ondataavailable = e => {
                if (e.data && e.data.size > 0) this.recordChunks.push(e.data);
            };
            recorder.onstop = () => {
                try { recAudioSrc?.stop(); } catch {}
                try { recAudioCtx?.close?.(); } catch {}
                stream.getTracks().forEach(t => t.stop());
                if (this.recordRafId) {
                    cancelAnimationFrame(this.recordRafId);
                    this.recordRafId = null;
                }
                const chunks = this.recordChunks;
                this.recordChunks = [];
                this.mediaRecorder = null;
                this.isRecording = false;
                this.setExportLock(false);
                video.loop = this.videoLoop;
                d.exportVideoBtn.classList.remove('is-recording');
                d.exportVideoBtn.innerHTML = '<i class="fas fa-film" aria-hidden="true"></i><span>匯出影片</span>';
                d.recordStatus.classList.add('hidden');
                if (this._cancelRecordDiscard) {
                    this._cancelRecordDiscard = false;
                    return;
                }
                if (chunks.length) {
                    const blob = new Blob(chunks, { type: picked.mime });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${this.sourceName}-shot-${fps}fps.${picked.ext}`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 2000);
                    this.showNotification?.(`影片匯出完成（${picked.ext.toUpperCase()}・${recCanvas.width}×${recCanvas.height}）✓`, 4000);
                }
            };

            // Reset video to start without loop so recording ends cleanly at video duration
            const layerCache = this.buildVideoLayerCache(logical.w, logical.h, recCanvas.width, recCanvas.height);
            let lastUiUpdate = 0;
            const drawRecFrame = () => {
                if (layerCache) {
                    this.drawCachedVideoFrame(recCanvas, video, layerCache);
                } else {
                    this.renderComposition(recCanvas, logical.w, logical.h, recScale, false, true);
                }
            };
            video.loop = false;
            await this.seekVideoTo(video, 0);
            drawRecFrame();
            recorder.start(200);
            if (recAudioSrc) {
                try {
                    recAudioCtx?.resume?.();
                    recAudioSrc.start(0);
                } catch {}
            }

            const drawLoop = () => {
                if (!this.isRecording) return;
                drawRecFrame();
                const now = performance.now();
                if (now - lastUiUpdate >= 100 || video.ended) {
                    lastUiUpdate = now;
                    const pct = video.duration ? Math.min(100, Math.round((video.currentTime / video.duration) * 100)) : 0;
                    d.recordBar.style.width = `${pct}%`;
                    d.recordText.textContent = `錄製影片中… ${pct}%`;
                }
                if (video.ended) {
                    this.stopVideoRecording(false);
                    return;
                }
                this.recordRafId = requestAnimationFrame(drawLoop);
            };
            video.play().then(() => {
                this.videoPlaying = true;
                this.syncVideoUI();
                this.recordRafId = requestAnimationFrame(drawLoop);
            }).catch(() => {
                this.stopVideoRecording(true);
                this.showNotification?.('影片播放失敗，無法開始錄製。', 4000);
            });
        },

        stopVideoRecording(discard) {
            if (this.isWebCodecsExporting) {
                this._cancelWebCodecs = true;
            }
            if (!this.isRecording || !this.mediaRecorder) return;
            this._cancelRecordDiscard = Boolean(discard);
            if (this.recordRafId) {
                cancelAnimationFrame(this.recordRafId);
                this.recordRafId = null;
            }
            try {
                if (this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
            } catch {}
        },
    };

    global.ShotTool = ShotTool;
})(window);
