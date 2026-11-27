(function() {
    'use strict';

    const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

    function parseSafeHttpUrl(rawUrl) {
        if (!rawUrl) return null;
        try {
            const parsed = new URL(rawUrl.trim());
            return (parsed.protocol === 'http:' || parsed.protocol === 'https:') ? parsed : null;
        } catch {
            return null;
        }
    }

    function getYouTubeId(parsed) {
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
    }

    function detectSource(rawUrl) {
        const parsed = parseSafeHttpUrl(rawUrl);
        if (!parsed) return null;
        const youtubeId = getYouTubeId(parsed);
        if (youtubeId) return { type: 'youtube', url: parsed.href, youtubeId };
        const pathname = parsed.pathname.toLowerCase();
        if (pathname.endsWith('.m3u8')) return { type: 'hls', url: parsed.href, youtubeId: null };
        if (pathname.endsWith('.mp4') || pathname.endsWith('.webm')) return { type: 'file', url: parsed.href, youtubeId: null };
        return null;
    }

    function parseSubtitlesParam(rawSub, isYoutube) {
        if (isYoutube || !rawSub) return [];
        try {
            const parsed = JSON.parse(rawSub);
            if (!Array.isArray(parsed)) return [];
            return parsed.map(item => {
                if (!Array.isArray(item) || item.length < 3) return null;
                const [label, srclang, rawSrc] = item;
                if (typeof label !== 'string' || typeof srclang !== 'string' || typeof rawSrc !== 'string') return null;
                const safeSrc = parseSafeHttpUrl(rawSrc);
                if (!label.trim() || !srclang.trim() || !safeSrc) return null;
                return { label: label.trim(), srclang: srclang.trim(), src: safeSrc.href };
            }).filter(Boolean);
        } catch {
            return [];
        }
    }

    function parseConfigFromQuery(search) {
        const params = new URLSearchParams(search);
        const source = detectSource(params.get('url') || '');
        if (!source) return null;

        const isYoutube = source.type === 'youtube';
        const isHLS = source.type === 'hls';
        const enabledTokens = new Set((params.get('c') || '').split(',').map(s => s.trim()).filter(Boolean));
        const has = token => enabledTokens.has(token);
        const subtitles = parseSubtitlesParam(params.get('sub'), isYoutube);

        return {
            ...source,
            autoplay: params.get('autoplay') === '1' || params.get('autoplay') === 'true',
            loop: params.get('loop') === '1' || params.get('loop') === 'true',
            showPlayPause: has('play'),
            showBigPlayButton: has('big'),
            showRewind: has('rw'),
            showForward: has('fw'),
            showProgressBar: has('bar'),
            showVolume: has('vol'),
            showSpeedControl: has('spd'),
            showQualityControl: isHLS && has('ql'),
            showPip: !isYoutube && has('pip'),
            showAirplay: !isYoutube && has('air'),
            showFullscreen: has('fs'),
            subtitles,
            showSubtitles: !isYoutube && subtitles.length > 0,
            showCaptions: isYoutube && has('cc'),
        };
    }

    function formatTime(time) {
        return (!isFinite(time) || time < 0) ? '0:00' : `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
    }

    function loadExternalScript(src) {
        return new Promise((resolve, reject) => {
            const tag = document.createElement('script');
            tag.src = src;
            tag.onload = resolve;
            tag.onerror = reject;
            document.head.appendChild(tag);
        });
    }

    function createMenuOptionItem(labelText, datasetProps, isActive = false) {
        const li = document.createElement('li');
        li.setAttribute('role', 'none');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `menu-option${isActive ? ' active' : ''}`;
        btn.setAttribute('role', 'menuitemradio');
        btn.setAttribute('aria-checked', String(isActive));
        Object.entries(datasetProps).forEach(([k, v]) => { btn.dataset[k] = String(v); });

        const check = document.createElement('i');
        check.className = 'fas fa-check menu-check';
        check.setAttribute('aria-hidden', 'true');

        const span = document.createElement('span');
        span.className = 'menu-option-label';
        span.textContent = labelText;

        btn.appendChild(check);
        btn.appendChild(span);
        li.appendChild(btn);
        return li;
    }

    function configureControlsUI(config) {
        const player = document.getElementById('player');
        const controls = player.querySelector('.controls');
        const isEmbedded = (() => { try { return window.self !== window.top; } catch { return true; } })();
        const isYoutube = config.type === 'youtube';
        const hasStaticSettings = (!isYoutube && config.showSpeedControl) || config.showPip || config.showSubtitles || config.showQualityControl;
        const hasAnySettings = hasStaticSettings || config.showAirplay || (isYoutube && (config.showSpeedControl || config.showCaptions));
        const controlsHidden = !config.showPlayPause && !config.showRewind && !config.showForward && !config.showProgressBar && !config.showVolume && !hasAnySettings && !config.showFullscreen;

        if (isEmbedded) player.classList.add('is-embedded');
        if (isYoutube) player.classList.add('is-youtube');
        if (controlsHidden) player.classList.add('controls-completely-disabled');

        const toggleDisplay = (el, visible, displayVal = '') => {
            if (el) el.style.display = visible ? displayVal : 'none';
        };

        toggleDisplay(document.getElementById('bigPlay'), config.showBigPlayButton);
        toggleDisplay(controls, !controlsHidden);
        toggleDisplay(document.getElementById('current'), config.showProgressBar);
        toggleDisplay(document.getElementById('progress'), config.showProgressBar);
        toggleDisplay(document.getElementById('duration'), config.showProgressBar);
        toggleDisplay(document.getElementById('rewindBtn'), config.showRewind);
        toggleDisplay(document.getElementById('play'), config.showPlayPause);
        toggleDisplay(document.getElementById('forwardBtn'), config.showForward);
        toggleDisplay(document.getElementById('mute'), config.showVolume);
        toggleDisplay(document.getElementById('settingsContainer'), hasStaticSettings);
        toggleDisplay(document.getElementById('fullscreen'), config.showFullscreen);

        toggleDisplay(document.getElementById('speedMenuEntry'), !isYoutube && config.showSpeedControl);
        toggleDisplay(document.getElementById('qualityMenuEntry'), config.showQualityControl);
        toggleDisplay(document.getElementById('captionsMenuEntry'), config.showSubtitles);
        toggleDisplay(document.getElementById('pipMenuEntry'), config.showPip);

        if (!isYoutube && config.showSpeedControl) {
            const speedList = document.getElementById('speedOptionsList');
            speedList.replaceChildren();
            SPEED_OPTIONS.forEach(speed => {
                speedList.appendChild(createMenuOptionItem(speed === 1 ? '正常' : `${speed}x`, { speed }, speed === 1));
            });
        }

        if (config.showSubtitles) {
            const captionList = document.getElementById('captionOptionsList');
            config.subtitles.forEach(track => {
                captionList.appendChild(createMenuOptionItem(track.label, { lang: track.srclang }, false));
            });
        }
    }

    function createSettingsMenuController({ video, getHls, onSpeedChange, onCaptionChange, onPip, onAirplay, onOpen, onClose }) {
        const settingsContainer = document.getElementById('settingsContainer');
        const settingsBtn = document.getElementById('settingsBtn');
        const settingsMenu = document.getElementById('settingsMenu');
        const speedEntry = document.getElementById('speedMenuEntry');
        const qualityEntry = document.getElementById('qualityMenuEntry');
        const captionsEntry = document.getElementById('captionsMenuEntry');
        const pipEntry = document.getElementById('pipMenuEntry');
        const airplayEntry = document.getElementById('airplayMenuEntry');
        const speedList = document.getElementById('speedOptionsList');
        const qualityList = document.getElementById('qualityOptionsList');
        const captionList = document.getElementById('captionOptionsList');

        if (!settingsContainer || !settingsBtn || !settingsMenu) {
            return {
                isOpen: () => false,
                open: () => {},
                close: () => {},
                setAirplayAvailable: () => {},
                setQualityLevels: () => {},
                setSpeedOptions: () => {},
                syncSpeedValue: () => {},
                setCaptionOptions: () => {},
            };
        }

        const isOpen = () => settingsMenu.classList.contains('show');
        const isEntryVisible = entry => Boolean(entry && entry.style.display !== 'none');

        const showPanel = panelId => {
            settingsMenu.querySelectorAll('.settings-menu-panel').forEach(panel => {
                const active = panel.dataset.panelId === panelId;
                panel.classList.toggle('active', active);
                if (active) {
                    const list = panel.querySelector('.panel-options-list');
                    if (list) list.scrollTop = 0;
                }
            });
        };

        const open = (panelId = 'main') => {
            showPanel(panelId);
            settingsMenu.classList.add('show');
            settingsMenu.setAttribute('aria-hidden', 'false');
            settingsBtn.setAttribute('aria-expanded', 'true');
            onOpen?.();
        };

        const close = ({ restoreFocus = false } = {}) => {
            if (!isOpen()) return;
            settingsMenu.classList.remove('show');
            settingsMenu.setAttribute('aria-hidden', 'true');
            settingsBtn.setAttribute('aria-expanded', 'false');
            showPanel('main');
            if (restoreFocus) settingsBtn.focus();
            onClose?.();
        };

        const updateSettingsVisibility = () => {
            const anyVisible = [speedEntry, qualityEntry, captionsEntry, pipEntry, airplayEntry].some(isEntryVisible);
            settingsContainer.style.display = anyVisible ? '' : 'none';
            if (!anyVisible) close();
        };

        const setActiveOption = (panelId, activeBtn) => {
            settingsMenu.querySelectorAll(`[data-panel-id="${panelId}"] .menu-option`).forEach(btn => {
                const isSelected = btn === activeBtn;
                btn.classList.toggle('active', isSelected);
                btn.setAttribute('aria-checked', String(isSelected));
            });
        };

        const setMainValue = (panelName, valueText) => {
            const valEl = settingsMenu.querySelector(`[data-action="panel"][data-panel="${panelName}"] .value`);
            if (valEl) valEl.textContent = valueText;
        };

        const setAirplayAvailable = available => {
            if (airplayEntry) airplayEntry.style.display = available ? '' : 'none';
            updateSettingsVisibility();
        };

        const setQualityLevels = levels => {
            if (!qualityList) return;
            qualityList.replaceChildren();
            qualityList.appendChild(createMenuOptionItem('自動', { level: -1 }, true));
            if (Array.isArray(levels) && levels.length > 1) {
                levels.forEach((lvl, index) => {
                    qualityList.appendChild(createMenuOptionItem(`${lvl.height}p`, { level: index }, false));
                });
            }
        };

        const syncSpeedValue = rate => {
            const rateStr = String(rate);
            const activeBtn = speedList?.querySelector(`.menu-option[data-speed="${CSS.escape(rateStr)}"]`) || null;
            setMainValue('speed', rate === 1 ? '正常' : `${rate}x`);
            if (activeBtn) setActiveOption('speed', activeBtn);
        };

        const setSpeedOptions = (rates, currentRate = 1) => {
            const validRates = Array.isArray(rates) ? rates : [];
            const visible = validRates.length > 1;
            if (speedEntry) speedEntry.style.display = visible ? '' : 'none';
            if (speedList) {
                speedList.replaceChildren();
                if (visible) {
                    validRates.forEach(rate => {
                        speedList.appendChild(createMenuOptionItem(rate === 1 ? '正常' : `${rate}x`, { speed: rate }, rate === currentRate));
                    });
                }
            }
            syncSpeedValue(visible ? currentRate : 1);
            if (!visible && settingsMenu.querySelector('.settings-menu-panel.active')?.dataset.panelId === 'speed') {
                showPanel('main');
            }
            updateSettingsVisibility();
        };

        const syncCaptionValue = langKey => {
            const targetKey = String(langKey ?? 'off');
            const activeBtn = captionList?.querySelector(`.menu-option[data-lang="${CSS.escape(targetKey)}"]`)
                || captionList?.querySelector('.menu-option[data-lang="off"]')
                || null;
            const labelText = activeBtn?.querySelector('.menu-option-label')?.textContent || '關閉';
            setMainValue('captions', targetKey === 'off' ? '關閉' : labelText);
            if (activeBtn) setActiveOption('captions', activeBtn);
        };

        const setCaptionOptions = (tracks, activeKey = 'off') => {
            const validTracks = Array.isArray(tracks) ? tracks : [];
            const visible = validTracks.length > 0;
            if (captionsEntry) captionsEntry.style.display = visible ? '' : 'none';
            if (captionList) {
                captionList.replaceChildren();
                captionList.appendChild(createMenuOptionItem('關閉', { lang: 'off' }, activeKey === 'off'));
                if (visible) {
                    validTracks.forEach(track => {
                        captionList.appendChild(createMenuOptionItem(track.label, { lang: track.key }, track.key === activeKey));
                    });
                }
            }
            syncCaptionValue(visible ? activeKey : 'off');
            if (!visible && settingsMenu.querySelector('.settings-menu-panel.active')?.dataset.panelId === 'captions') {
                showPanel('main');
            }
            updateSettingsVisibility();
        };

        settingsBtn.addEventListener('click', e => {
            e.stopPropagation();
            if (isOpen()) close();
            else open('main');
        });

        settingsMenu.addEventListener('click', e => {
            e.stopPropagation();
            const backBtn = e.target.closest('[data-action="back"]');
            if (backBtn) {
                showPanel('main');
                return;
            }

            const itemBtn = e.target.closest('.menu-item, .menu-option');
            if (!itemBtn) return;

            const { action, panel, speed, lang, level } = itemBtn.dataset;
            if (action === 'panel' && panel) {
                showPanel(panel);
            } else if (action === 'pip') {
                onPip?.();
                close();
            } else if (action === 'airplay') {
                onAirplay?.();
                close();
            } else if (speed !== undefined) {
                const parsedSpeed = parseFloat(speed);
                if (onSpeedChange) onSpeedChange(parsedSpeed);
                else if (video) video.playbackRate = parsedSpeed;
                setMainValue('speed', speed === '1' ? '正常' : `${speed}x`);
                setActiveOption('speed', itemBtn);
                close();
            } else if (lang !== undefined) {
                if (onCaptionChange) {
                    onCaptionChange(lang);
                } else if (video) {
                    for (const track of video.textTracks) {
                        track.mode = track.language === lang ? 'showing' : 'hidden';
                    }
                }
                const labelText = itemBtn.querySelector('.menu-option-label')?.textContent || '關閉';
                setMainValue('captions', lang === 'off' ? '關閉' : labelText);
                setActiveOption('captions', itemBtn);
                close();
            } else if (level !== undefined) {
                const hls = getHls?.();
                if (!hls) return;
                const levelIdx = parseInt(level, 10);
                hls.currentLevel = levelIdx;
                setMainValue('quality', level === '-1' ? '自動' : `${hls.levels[levelIdx]?.height ?? ''}p`);
                setActiveOption('quality', itemBtn);
                close();
            }
        });

        document.addEventListener('click', e => {
            if (isOpen() && !e.target.closest('.settings-container')) close();
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && isOpen()) {
                e.preventDefault();
                e.stopPropagation();
                close({ restoreFocus: true });
            }
        });

        return {
            isOpen,
            open,
            close,
            setAirplayAvailable,
            setQualityLevels,
            setSpeedOptions,
            syncSpeedValue,
            setCaptionOptions,
        };
    }

    function initFileOrHlsPlayer(config) {
        const player = document.getElementById('player');
        const mediaMount = document.getElementById('mediaMount');
        const video = document.createElement('video');
        video.id = 'video';
        video.preload = 'metadata';
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');
        if (config.autoplay) {
            video.autoplay = true;
            video.muted = true;
        }
        if (config.loop) video.loop = true;

        config.subtitles.forEach(trackInfo => {
            const trackEl = document.createElement('track');
            trackEl.kind = 'captions';
            trackEl.label = trackInfo.label;
            trackEl.srclang = trackInfo.srclang;
            trackEl.src = trackInfo.src;
            video.appendChild(trackEl);
        });
        mediaMount.appendChild(video);

        const playBtn = document.getElementById('play');
        const bigPlayBtn = document.getElementById('bigPlay');
        const rewindBtn = document.getElementById('rewindBtn');
        const forwardBtn = document.getElementById('forwardBtn');
        const liveBadge = document.getElementById('liveBadge');
        const muteBtn = document.getElementById('mute');
        const fsBtn = document.getElementById('fullscreen');
        const progress = document.getElementById('progress');
        const progressBar = document.getElementById('progressBar');
        const bufferBar = document.getElementById('bufferBar');
        const curEl = document.getElementById('current');
        const durEl = document.getElementById('duration');
        const rewindIndicator = document.getElementById('rewindIndicator');
        const forwardIndicator = document.getElementById('forwardIndicator');
        const playIcon = playBtn?.querySelector('i');
        const muteIcon = muteBtn?.querySelector('i');
        const fsIcon = fsBtn?.querySelector('i');

        let hls = null;
        let isHlsLive = false;
        let isScrubbing = false;
        let lastTap = 0;
        let singleTapTimer;
        let controlsTimeout;
        let seekIndicatorTimer;
        let isAutoplayInitial = video.autoplay;
        let menuController;

        const isLiveStream = () => isHlsLive || video.duration === Infinity;
        const getSeekableRange = () => {
            if (!video.seekable || video.seekable.length === 0) return null;
            const start = video.seekable.start(0);
            const end = video.seekable.end(video.seekable.length - 1);
            return (isFinite(start) && isFinite(end) && end - start > 1) ? { start, end } : null;
        };
        const getLiveEdge = () => {
            const range = getSeekableRange();
            if (hls && Number.isFinite(hls.liveSyncPosition)) {
                return range ? Math.min(hls.liveSyncPosition, range.end) : hls.liveSyncPosition;
            }
            return range ? range.end : null;
        };
        const jumpToLive = () => {
            const liveEdge = getLiveEdge();
            if (liveEdge !== null) {
                video.currentTime = liveEdge;
            }
            if (video.paused) video.play().catch(() => {});
        };
        const updateTimeAndProgressUI = () => {
            const live = isLiveStream();
            player.classList.toggle('is-live', live);
            if (liveBadge) liveBadge.style.display = live ? 'inline-flex' : 'none';

            if (live) {
                const range = getSeekableRange();
                const liveEdge = getLiveEdge();
                const hasStarted = video.played.length > 0 || video.currentTime > 0;
                const behind = (hasStarted && liveEdge !== null) ? Math.max(0, liveEdge - video.currentTime) : 0;
                const isBehindLive = hasStarted && liveEdge !== null && behind > 15;

                liveBadge?.classList.toggle('is-behind-live', isBehindLive);
                progress?.classList.toggle('is-unseekable', !range);

                if (config.showProgressBar) {
                    if (durEl) durEl.style.display = 'none';
                    if (curEl) curEl.style.display = 'none';
                    if (!isScrubbing && progressBar?.style) {
                        if (range) {
                            const pct = Math.min(Math.max((video.currentTime - range.start) / (range.end - range.start), 0), 1) * 100;
                            progressBar.style.width = `${pct}%`;
                        } else {
                            progressBar.style.width = '100%';
                        }
                    }
                    if (bufferBar?.style) {
                        if (range && video.buffered.length > 0) {
                            const bufEnd = video.buffered.end(video.buffered.length - 1);
                            const bufPct = Math.min(Math.max((bufEnd - range.start) / (range.end - range.start), 0), 1) * 100;
                            bufferBar.style.width = `${bufPct}%`;
                        } else {
                            bufferBar.style.width = range ? '0%' : '100%';
                        }
                    }
                }
                return;
            }

            progress?.classList.remove('is-unseekable');
            if (config.showProgressBar) {
                if (curEl) {
                    curEl.style.display = '';
                    curEl.textContent = formatTime(video.currentTime);
                }
                if (durEl) {
                    durEl.style.display = '';
                    durEl.textContent = formatTime(video.duration);
                }
                if (!isScrubbing && progressBar?.style && video.duration) {
                    progressBar.style.width = `${video.currentTime / video.duration * 100}%`;
                }
                if (video.buffered.length > 0 && bufferBar?.style && video.duration) {
                    bufferBar.style.width = `${video.buffered.end(video.buffered.length - 1) / video.duration * 100}%`;
                }
            }
        };

        const hidePlayerControls = () => {
            if (!video.paused && !menuController?.isOpen()) player.classList.add('hide-controls');
        };
        const showPlayerControls = () => {
            clearTimeout(controlsTimeout);
            player.classList.remove('hide-controls');
            if (!video.paused && !menuController?.isOpen()) controlsTimeout = setTimeout(hidePlayerControls, 3000);
        };
        const togglePlay = () => (video.paused ? video.play().catch(() => {}) : video.pause());
        const seek = seconds => {
            if (isFinite(video.duration)) {
                video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + seconds));
                return;
            }
            const range = getSeekableRange();
            if (range) {
                video.currentTime = Math.max(range.start, Math.min(range.end, video.currentTime + seconds));
            }
        };
        const toggleMute = () => { video.muted = !video.muted; };
        const toggleFullscreen = () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else if (player.requestFullscreen) player.requestFullscreen();
            else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
        };
        const togglePip = () => (document.pictureInPictureElement ? document.exitPictureInPicture() : video.requestPictureInPicture?.());
        const toggleAirplay = () => video.webkitShowPlaybackTargetPicker?.();

        menuController = createSettingsMenuController({
            video,
            getHls: () => hls,
            onPip: togglePip,
            onAirplay: toggleAirplay,
            onOpen: showPlayerControls,
            onClose: showPlayerControls,
        });

        if (config.showAirplay && 'webkitShowPlaybackTargetPicker' in video) {
            video.addEventListener('webkitplaybacktargetavailabilitychanged', event => {
                menuController.setAirplayAvailable(event.availability === 'available');
            });
        }

        document.addEventListener('contextmenu', e => e.preventDefault());

        const setupSource = () => {
            if (config.type === 'hls' && typeof window.Hls !== 'undefined' && window.Hls.isSupported()) {
                hls = new window.Hls();
                hls.loadSource(config.url);
                hls.attachMedia(video);
                hls.on(window.Hls.Events.ERROR, (event, data) => {
                    if (!data.fatal) return;
                    if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
                    else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
                    else hls.destroy();
                });
                hls.on(window.Hls.Events.LEVEL_LOADED, (event, data) => {
                    isHlsLive = Boolean(data?.details?.live);
                    updateTimeAndProgressUI();
                });
                if (config.showQualityControl) {
                    hls.on(window.Hls.Events.MANIFEST_PARSED, (event, data) => {
                        menuController.setQualityLevels(data.levels);
                    });
                }
            } else {
                video.src = config.url;
            }
        };

        if (config.type === 'hls') {
            loadExternalScript('https://cdn.jsdelivr.net/npm/hls.js@1').then(setupSource).catch(() => {
                video.src = config.url;
            });
        } else {
            setupSource();
        }

        if (video.muted && muteIcon) muteIcon.className = 'fas fa-volume-mute';

        const showSeekIndicator = indicator => {
            if (!indicator) return;
            clearTimeout(seekIndicatorTimer);
            indicator.classList.remove('show');
            void indicator.offsetWidth;
            indicator.classList.add('show');
            seekIndicatorTimer = setTimeout(() => indicator.classList.remove('show'), 600);
        };

        video.addEventListener('loadedmetadata', () => {
            if (!player.classList.contains('is-embedded') && video.videoWidth && video.videoHeight) {
                player.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
            }
            updateTimeAndProgressUI();
        });
        video.addEventListener('durationchange', updateTimeAndProgressUI);
        video.addEventListener('timeupdate', updateTimeAndProgressUI);
        video.addEventListener('progress', updateTimeAndProgressUI);
        video.addEventListener('volumechange', () => {
            if (muteIcon) muteIcon.className = video.muted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
        });
        video.addEventListener('play', () => {
            player.classList.add('is-playing');
            if (playIcon) playIcon.className = 'fas fa-pause';
            if (isAutoplayInitial) { isAutoplayInitial = false; return; }
            showPlayerControls();
        });
        video.addEventListener('pause', () => {
            player.classList.remove('is-playing');
            if (playIcon) playIcon.className = 'fas fa-play';
            showPlayerControls();
        });

        playBtn?.addEventListener('click', togglePlay);
        bigPlayBtn?.addEventListener('click', togglePlay);
        rewindBtn?.addEventListener('click', () => seek(-10));
        forwardBtn?.addEventListener('click', () => seek(10));
        liveBadge?.addEventListener('click', jumpToLive);
        muteBtn?.addEventListener('click', toggleMute);
        fsBtn?.addEventListener('click', toggleFullscreen);
        player.addEventListener('mousemove', showPlayerControls);
        player.addEventListener('touchstart', showPlayerControls, { passive: true });
        player.addEventListener('mouseleave', hidePlayerControls);
        player.addEventListener('click', e => {
            if (e.target.closest('.controls') || e.target.closest('.big-play-button')) return;
            const tapLength = Date.now() - lastTap;
            clearTimeout(singleTapTimer);
            if (tapLength < 300 && tapLength > 0) {
                const rect = player.getBoundingClientRect();
                const seekSeconds = e.clientX - rect.left < rect.width / 2 ? -10 : 10;
                seek(seekSeconds);
                showSeekIndicator(seekSeconds < 0 ? rewindIndicator : forwardIndicator);
            } else {
                singleTapTimer = setTimeout(togglePlay, 300);
            }
            lastTap = Date.now();
        });

        const scrub = e => {
            const rect = progress.getBoundingClientRect();
            if (rect.width <= 0) return;
            const percent = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
            if (isFinite(video.duration)) {
                video.currentTime = percent * video.duration;
                return;
            }
            const range = getSeekableRange();
            if (range) {
                video.currentTime = range.start + percent * (range.end - range.start);
            }
        };
        progress?.addEventListener('pointerdown', e => {
            if (e.button !== 0) return;
            isScrubbing = true;
            document.body.style.cursor = 'ew-resize';
            progress.setPointerCapture(e.pointerId);
            scrub(e);
            const onPointerMove = ev => { if (isScrubbing) scrub(ev); };
            const onPointerUp = () => {
                isScrubbing = false;
                document.body.style.cursor = '';
                progress.releasePointerCapture?.(e.pointerId);
                document.removeEventListener('pointermove', onPointerMove);
                document.removeEventListener('pointerup', onPointerUp);
            };
            document.addEventListener('pointermove', onPointerMove);
            document.addEventListener('pointerup', onPointerUp);
        });

        document.addEventListener('fullscreenchange', () => {
            if (fsIcon) fsIcon.className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand';
        });
        document.addEventListener('keydown', e => {
            if (e.target.closest?.('.settings-menu') || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
            switch (e.key.toLowerCase()) {
                case ' ': e.preventDefault(); togglePlay(); break;
                case 'm': toggleMute(); break;
                case 'f': toggleFullscreen(); break;
                case 'arrowright': seek(5); break;
                case 'arrowleft': seek(-5); break;
            }
        });
    }

    function initYoutubePlayer(config) {
        const playerContainer = document.getElementById('player');
        const mediaMount = document.getElementById('mediaMount');
        const ytIframe = document.createElement('iframe');
        ytIframe.id = 'youtube-player';
        ytIframe.title = 'YouTube video player';
        ytIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        ytIframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        ytIframe.allowFullscreen = true;
        mediaMount.appendChild(ytIframe);

        const playBtn = document.getElementById('play');
        const bigPlayBtn = document.getElementById('bigPlay');
        const rewindBtn = document.getElementById('rewindBtn');
        const forwardBtn = document.getElementById('forwardBtn');
        const liveBadge = document.getElementById('liveBadge');
        const muteBtn = document.getElementById('mute');
        const fsBtn = document.getElementById('fullscreen');
        const progress = document.getElementById('progress');
        const progressBar = document.getElementById('progressBar');
        const bufferBar = document.getElementById('bufferBar');
        const curEl = document.getElementById('current');
        const durEl = document.getElementById('duration');
        const playIcon = playBtn?.querySelector('i');
        const muteIcon = muteBtn?.querySelector('i');
        const fsIcon = fsBtn?.querySelector('i');

        let ytPlayer;
        let progressUpdateInterval;
        let isScrubbing = false;
        let controlsTimeout;
        let isAutoplayInitial = config.autoplay;
        let isYoutubeLive = false;
        let lastObservedDuration = 0;
        let captionsModuleLoaded = false;
        let youtubeCaptionTracks = [];
        let lastCaptionSignature = '';
        let lastSpeedSignature = '';
        let menuController;

        const getCaptionModuleName = () => {
            const modules = ytPlayer?.getOptions?.();
            if (!Array.isArray(modules)) return null;
            if (modules.includes('captions')) return 'captions';
            if (modules.includes('cc')) return 'cc';
            return null;
        };
        const getTrackKey = (track, index) => `${track?.languageCode || ''}:${track?.kind || ''}:${index}`;
        const findTrackKey = (tracks, activeTrack) => {
            if (!activeTrack?.languageCode) return 'off';
            const exactIdx = tracks.findIndex(t => t.languageCode === activeTrack.languageCode && (!activeTrack.kind || t.kind === activeTrack.kind));
            const fallbackIdx = exactIdx >= 0 ? exactIdx : tracks.findIndex(t => t.languageCode === activeTrack.languageCode);
            return fallbackIdx >= 0 ? getTrackKey(tracks[fallbackIdx], fallbackIdx) : 'off';
        };
        const syncYoutubeSpeedMenu = () => {
            if (!config.showSpeedControl || !menuController) return;
            if (isYoutubeLive) {
                if (lastSpeedSignature !== 'live') {
                    lastSpeedSignature = 'live';
                    menuController.setSpeedOptions([], 1);
                }
                return;
            }
            const rates = ytPlayer?.getAvailablePlaybackRates?.();
            if (!Array.isArray(rates)) return;
            const currentRate = ytPlayer?.getPlaybackRate?.() || 1;
            const sig = `${rates.join(',')}|${currentRate}`;
            if (sig === lastSpeedSignature) return;
            lastSpeedSignature = sig;
            menuController.setSpeedOptions(rates, currentRate);
        };
        const syncYoutubeCaptionsMenu = () => {
            if (!config.showCaptions || !menuController || playerContainer.classList.contains('controls-completely-disabled')) return;
            const mod = getCaptionModuleName();
            if (!mod) return;
            const rawTracks = ytPlayer?.getOption?.(mod, 'tracklist');
            if (!Array.isArray(rawTracks)) return;
            const activeTrack = ytPlayer?.getOption?.(mod, 'track');
            const activeKey = findTrackKey(rawTracks, activeTrack);
            const sig = `${rawTracks.map((t, i) => `${getTrackKey(t, i)}:${t.displayName || t.name || t.languageName || ''}`).join('|')}#${activeKey}`;
            if (sig === lastCaptionSignature) return;
            lastCaptionSignature = sig;
            youtubeCaptionTracks = rawTracks;
            const formatted = rawTracks.map((track, index) => ({
                key: getTrackKey(track, index),
                label: track.displayName || track.name || track.languageName || track.languageCode || `字幕 ${index + 1}`,
            }));
            menuController.setCaptionOptions(formatted, activeKey);
        };
        const ensureYoutubeCaptionsModule = () => {
            if (!config.showCaptions || captionsModuleLoaded || !ytPlayer?.loadModule || playerContainer.classList.contains('controls-completely-disabled')) return;
            captionsModuleLoaded = true;
            try {
                ytPlayer.loadModule('captions');
            } catch {}
            setTimeout(syncYoutubeCaptionsMenu, 250);
        };

        const detectYoutubeLive = () => {
            const videoData = ytPlayer?.getVideoData?.();
            if (typeof videoData?.isLive === 'boolean') {
                isYoutubeLive = videoData.isLive;
                return isYoutubeLive;
            }
            if (videoData?.isWindowedLive === true) {
                isYoutubeLive = true;
                return isYoutubeLive;
            }
            const duration = ytPlayer?.getDuration?.() || 0;
            const isPlaying = ytPlayer?.getPlayerState?.() === window.YT?.PlayerState?.PLAYING;
            if (isPlaying) {
                if (duration === 0 || (lastObservedDuration > 0 && duration - lastObservedDuration > 0.5)) {
                    isYoutubeLive = true;
                }
                if (duration > 0) lastObservedDuration = duration;
            }
            return isYoutubeLive;
        };
        const hasYoutubeDvr = () => {
            const duration = ytPlayer?.getDuration?.() || 0;
            return duration > 0 && ytPlayer?.getVideoData?.()?.allowLiveDvr !== false;
        };
        const jumpToLive = () => {
            const duration = ytPlayer?.getDuration?.() || 0;
            if (duration > 0) ytPlayer?.seekTo?.(duration, true);
            ytPlayer?.playVideo?.();
        };
        const updateMuteIcon = () => {
            if (muteIcon && typeof ytPlayer?.isMuted === 'function') {
                muteIcon.className = ytPlayer.isMuted() ? 'fas fa-volume-mute' : 'fas fa-volume-up';
            }
        };
        const updateProgress = () => {
            const live = detectYoutubeLive();
            syncYoutubeSpeedMenu();
            const currentTime = ytPlayer?.getCurrentTime?.() || 0;
            const duration = ytPlayer?.getDuration?.() || 0;

            playerContainer.classList.toggle('is-live', live);
            if (liveBadge) liveBadge.style.display = live ? 'inline-flex' : 'none';

            if (live) {
                const hasDvrWindow = hasYoutubeDvr();
                const behind = (hasDvrWindow && currentTime > 0) ? Math.max(0, duration - currentTime) : 0;
                const isBehindLive = hasDvrWindow && currentTime > 0 && behind > 35;

                liveBadge?.classList.toggle('is-behind-live', isBehindLive);
                progress?.classList.toggle('is-unseekable', !hasDvrWindow);

                if (config.showProgressBar) {
                    if (durEl) durEl.style.display = 'none';
                    if (curEl) curEl.style.display = 'none';
                    if (!isScrubbing && progressBar?.style) {
                        progressBar.style.width = hasDvrWindow ? `${Math.min(100, currentTime / duration * 100)}%` : '100%';
                    }
                    if (bufferBar?.style) {
                        if (hasDvrWindow && typeof ytPlayer?.getVideoLoadedFraction === 'function') {
                            bufferBar.style.width = `${ytPlayer.getVideoLoadedFraction() * 100}%`;
                        } else {
                            bufferBar.style.width = hasDvrWindow ? '0%' : '100%';
                        }
                    }
                }
                return;
            }

            progress?.classList.remove('is-unseekable');
            if (config.showProgressBar) {
                if (curEl) {
                    curEl.style.display = '';
                    curEl.textContent = formatTime(currentTime);
                }
                if (durEl) {
                    durEl.style.display = '';
                    durEl.textContent = formatTime(duration);
                }
                if (!isScrubbing && progressBar?.style && duration > 0) progressBar.style.width = `${currentTime / duration * 100}%`;
                if (bufferBar?.style && typeof ytPlayer?.getVideoLoadedFraction === 'function') {
                    bufferBar.style.width = `${ytPlayer.getVideoLoadedFraction() * 100}%`;
                }
            }
        };
        const updateUI = () => {
            updateProgress();
            updateMuteIcon();
        };
        const hidePlayerControls = () => {
            if (ytPlayer?.getPlayerState?.() !== window.YT?.PlayerState?.PLAYING || menuController?.isOpen()) return;
            playerContainer.classList.add('hide-controls');
        };
        const showPlayerControls = () => {
            clearTimeout(controlsTimeout);
            playerContainer.classList.remove('hide-controls');
            if (ytPlayer?.getPlayerState?.() === window.YT?.PlayerState?.PLAYING && !menuController?.isOpen()) {
                controlsTimeout = setTimeout(hidePlayerControls, 3000);
            }
        };

        menuController = createSettingsMenuController({
            onSpeedChange: rate => {
                if (isYoutubeLive) return;
                ytPlayer?.setPlaybackRate?.(rate);
            },
            onCaptionChange: key => {
                const mod = getCaptionModuleName() || 'captions';
                if (key === 'off') {
                    ytPlayer?.setOption?.(mod, 'track', {});
                } else {
                    const idx = youtubeCaptionTracks.findIndex((t, i) => getTrackKey(t, i) === key);
                    const target = idx >= 0 ? youtubeCaptionTracks[idx] : null;
                    if (target) {
                        const trackParam = { languageCode: target.languageCode };
                        if (target.kind) trackParam.kind = target.kind;
                        ytPlayer?.setOption?.(mod, 'track', trackParam);
                    }
                }
                setTimeout(syncYoutubeCaptionsMenu, 100);
            },
            onOpen: showPlayerControls,
            onClose: showPlayerControls,
        });
        const togglePlay = () => {
            const playerState = ytPlayer?.getPlayerState?.();
            if (playerState === window.YT?.PlayerState?.PLAYING) ytPlayer.pauseVideo();
            else ytPlayer?.playVideo?.();
        };
        const seek = seconds => {
            if (isYoutubeLive && !hasYoutubeDvr()) return;
            const duration = ytPlayer?.getDuration?.() || 0;
            const nextTime = Math.max(0, (ytPlayer.getCurrentTime?.() || 0) + seconds);
            ytPlayer?.seekTo?.(duration > 0 ? Math.min(duration, nextTime) : nextTime, true);
        };
        const toggleMute = () => {
            if (ytPlayer?.isMuted?.()) ytPlayer.unMute();
            else ytPlayer?.mute?.();
            setTimeout(updateMuteIcon, 50);
        };
        const toggleFullscreen = () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else if (playerContainer.requestFullscreen) playerContainer.requestFullscreen();
        };
        const scrub = e => {
            if (isYoutubeLive && !hasYoutubeDvr()) return;
            const rect = progress.getBoundingClientRect();
            const duration = ytPlayer?.getDuration?.() || 0;
            if (rect.width <= 0 || duration <= 0) return;
            const percent = Math.min(Math.max(0, (e.clientX - rect.left) / rect.width), 1);
            ytPlayer.seekTo(percent * duration, true);
        };
        const onScrubStart = e => {
            if (e.button !== 0) return;
            isScrubbing = true;
            document.body.style.cursor = 'ew-resize';
            progress.setPointerCapture(e.pointerId);
            scrub(e);
            const onScrubMove = ev => { if (isScrubbing) scrub(ev); };
            const onScrubEnd = () => {
                isScrubbing = false;
                document.body.style.cursor = '';
                progress.releasePointerCapture?.(e.pointerId);
                document.removeEventListener('pointermove', onScrubMove);
                document.removeEventListener('pointerup', onScrubEnd);
            };
            document.addEventListener('pointermove', onScrubMove);
            document.addEventListener('pointerup', onScrubEnd);
        };
        const handleKeydown = e => {
            if (e.target.closest?.('.settings-menu') || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
            switch (e.key.toLowerCase()) {
                case ' ': e.preventDefault(); togglePlay(); break;
                case 'm': toggleMute(); break;
                case 'f': toggleFullscreen(); break;
                case 'arrowright': seek(5); break;
                case 'arrowleft': seek(-5); break;
            }
        };

        const bindEvents = () => {
            playBtn?.addEventListener('click', togglePlay);
            bigPlayBtn?.addEventListener('click', togglePlay);
            rewindBtn?.addEventListener('click', () => seek(-10));
            forwardBtn?.addEventListener('click', () => seek(10));
            liveBadge?.addEventListener('click', jumpToLive);
            muteBtn?.addEventListener('click', toggleMute);
            fsBtn?.addEventListener('click', toggleFullscreen);
            progress?.addEventListener('pointerdown', onScrubStart);
            document.addEventListener('fullscreenchange', () => {
                if (fsIcon) fsIcon.className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand';
                if (document.fullscreenElement === playerContainer) document.addEventListener('mousemove', showPlayerControls);
                else document.removeEventListener('mousemove', showPlayerControls);
            });
            playerContainer.addEventListener('mousemove', showPlayerControls);
            playerContainer.addEventListener('touchstart', showPlayerControls, { passive: true });
            playerContainer.addEventListener('mouseleave', hidePlayerControls);
            document.addEventListener('keydown', handleKeydown);
        };

        window.onYouTubeIframeAPIReady = () => {
            const params = new URLSearchParams({
                enablejsapi: '1',
                playsinline: '1',
                controls: '0',
                rel: '0',
                iv_load_policy: '3',
                disablekb: '0',
                autoplay: config.autoplay ? '1' : '0',
                mute: config.autoplay ? '1' : '0',
                loop: config.loop ? '1' : '0'
            });
            if (config.loop) params.set('playlist', config.youtubeId);
            if (window.location.origin && window.location.origin !== 'null') {
                params.set('origin', window.location.origin);
            }
            ytIframe.src = `https://www.youtube.com/embed/${encodeURIComponent(config.youtubeId)}?${params.toString()}`;
            ytPlayer = new window.YT.Player('youtube-player', {
                events: {
                    onReady: () => {
                        bindEvents();
                        updateUI();
                        syncYoutubeSpeedMenu();
                        syncYoutubeCaptionsMenu();
                        progressUpdateInterval = setInterval(updateProgress, 250);
                    },
                    onStateChange: event => {
                        const isPlaying = event.data === window.YT.PlayerState.PLAYING;
                        playerContainer.classList.toggle('is-playing', isPlaying);
                        if (playIcon) playIcon.className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
                        updateMuteIcon();
                        if (isPlaying) {
                            ensureYoutubeCaptionsModule();
                            syncYoutubeSpeedMenu();
                            syncYoutubeCaptionsMenu();
                        }
                        if (isPlaying && isAutoplayInitial) { isAutoplayInitial = false; return; }
                        showPlayerControls();
                    },
                    onPlaybackRateChange: event => {
                        if (config.showSpeedControl && !isYoutubeLive) {
                            menuController?.syncSpeedValue(event.data);
                        }
                    },
                    onApiChange: () => {
                        syncYoutubeCaptionsMenu();
                    }
                }
            });
        };

        loadExternalScript('https://www.youtube.com/iframe_api').catch(() => {});
    }

    function init() {
        const config = parseConfigFromQuery(window.location.search);
        if (!config) return;
        configureControlsUI(config);
        if (config.type === 'youtube') initYoutubePlayer(config);
        else initFileOrHlsPlayer(config);
    }

    document.addEventListener('DOMContentLoaded', init);
})();
