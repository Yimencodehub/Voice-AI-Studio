// Multilingual Text to Voice Converter - Crafted by Yimen
// Supports 85+ Languages & Accents, Voice Typing, MP3 Download, File Upload, Loop, Volume, Font Size, Theme & Shortcuts

// DOM Elements
const textInput = document.getElementById("text-input");
const languageSelect = document.getElementById("language-select");
const languageSearch = document.getElementById("language-search");
const customLangContainer = document.getElementById("custom-lang-container");
const customLangInput = document.getElementById("custom-lang-input");
const applyCustomLang = document.getElementById("apply-custom-lang");

const voiceSelect = document.getElementById("voice-select");
const rateSlider = document.getElementById("rate-slider");
const pitchSlider = document.getElementById("pitch-slider");
const volumeSlider = document.getElementById("volume-slider");
const rateVal = document.getElementById("rate-val");
const pitchVal = document.getElementById("pitch-val");
const volumeVal = document.getElementById("volume-val");

const listenBtn = document.getElementById("listen-btn");
const listenBtnText = document.getElementById("listen-btn-text");
const pauseBtn = document.getElementById("pause-btn");
const pauseBtnText = document.getElementById("pause-btn-text");
const stopBtn = document.getElementById("stop-btn");
const loopBtn = document.getElementById("loop-btn");
const loopBtnText = document.getElementById("loop-btn-text");
const downloadBtn = document.getElementById("download-btn");

const uploadBtn = document.getElementById("upload-btn");
const fileInput = document.getElementById("file-input");
const dropZone = document.getElementById("drop-zone");
const fontDecreaseBtn = document.getElementById("font-decrease-btn");
const fontIncreaseBtn = document.getElementById("font-increase-btn");

const micBtn = document.getElementById("mic-btn");
const micBtnText = document.getElementById("mic-btn-text");
const copyBtn = document.getElementById("copy-btn");
const clearBtn = document.getElementById("clear-btn");
const langPills = document.querySelectorAll(".lang-pill");

const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");
const themeText = document.getElementById("theme-text");

const historySection = document.getElementById("history-section");
const historyChips = document.getElementById("history-chips");
const clearHistoryBtn = document.getElementById("clear-history-btn");

const detectedLangBadge = document.getElementById("detected-lang-badge");
const charWordCount = document.getElementById("char-word-count");
const readingTime = document.getElementById("reading-time");
const statusBar = document.getElementById("status-bar");
const waveform = document.getElementById("waveform");
const statusText = document.getElementById("status-text");
const toast = document.getElementById("toast");

// Playback State
let currentAudio = null;
let audioQueue = [];
let isPlaying = false;
let isPaused = false;
let isLooping = false;
let currentEngine = "cloud"; // "cloud" or "browser"
let availableVoices = [];
let currentFontSize = 15;

// Speech Recognition (Voice Typing)
let recognition = null;
let isListening = false;

// Comprehensive Language Names Map (85+ World Languages & Accents)
const langNames = {
    auto: "✨ ራስ-ሰር ለይ (Auto Detect)",
    custom: "➕ Custom Language",

    // Popular & Regional
    am: "🇪🇹 አማርኛ (Amharic)",
    "en-US": "🇺🇸 English (United States)",
    "en-GB": "🇬🇧 English (United Kingdom)",
    "en-AU": "🇦🇺 English (Australia)",
    "en-CA": "🇨🇦 English (Canada)",
    "en-IN": "🇮🇳 English (India)",
    "en-IE": "🇮🇪 English (Ireland)",
    "en-NZ": "🇳🇿 English (New Zealand)",
    "en-ZA": "🇿🇦 English (South Africa)",
    en: "🇬🇧 English",

    ar: "🇸🇦 العربية (Arabic)",
    "es-ES": "🇪🇸 Español (España)",
    "es-MX": "🇲🇽 Español (México)",
    "es-US": "🇺🇸 Español (Estados Unidos)",
    "es-AR": "🇦🇷 Español (Argentina)",
    "es-CO": "🇨🇴 Español (Colombia)",
    "es-CL": "🇨🇱 Español (Chile)",
    es: "🇪🇸 Español",

    "fr-FR": "🇫🇷 Français (France)",
    "fr-CA": "🇨🇦 Français (Canada)",
    "fr-BE": "🇧🇪 Français (Belgique)",
    "fr-CH": "🇨🇭 Français (Suisse)",
    fr: "🇫🇷 Français",

    "de-DE": "🇩🇪 Deutsch (Deutschland)",
    "de-AT": "🇦🇹 Deutsch (Österreich)",
    "de-CH": "🇨🇭 Deutsch (Schweiz)",
    de: "🇩🇪 Deutsch",

    "it-IT": "🇮🇹 Italiano (Italia)",
    "it-CH": "🇨🇭 Italiano (Svizzera)",
    it: "🇮🇹 Italiano",

    "pt-BR": "🇧🇷 Português (Brasil)",
    "pt-PT": "🇵🇹 Português (Portugal)",
    pt: "🇵🇹 Português",

    "zh-CN": "🇨🇳 中文 (Mandarin Simplified)",
    "zh-TW": "🇹🇼 中文 (Traditional Taiwan)",
    yue: "🇭🇰 廣東話 (Cantonese)",
    hi: "🇮🇳 हिन्दी (Hindi)",
    ru: "🇷🇺 Русский (Russian)",
    tr: "🇹🇷 Türkçe (Turkish)",
    ja: "🇯🇵 日本語 (Japanese)",
    ko: "🇰🇷 한국어 (Korean)",

    // African
    sw: "🇰🇪 Kiswahili (Swahili)",
    ha: "🇳🇬 Hausa",
    af: "🇿🇦 Afrikaans",

    // European
    nl: "🇳🇱 Nederlands (Dutch)",
    el: "🇬🇷 Ελληνικά (Greek)",
    pl: "🇵🇱 Polski (Polish)",
    sv: "🇸🇪 Svenska (Swedish)",
    no: "🇳🇴 Norsk (Norwegian)",
    da: "🇩🇰 Dansk (Danish)",
    fi: "🇫🇮 Suomi (Finnish)",
    ro: "🇷🇴 Română (Romanian)",
    hu: "🇭🇺 Magyar (Hungarian)",
    cs: "🇨🇿 Čeština (Czech)",
    sk: "🇸🇰 Slovenčina (Slovak)",
    uk: "🇺🇦 Українська (Ukrainian)",
    hr: "🇭🇷 Hrvatski (Croatian)",
    bg: "🇧🇬 Български (Bulgarian)",
    sr: "🇷🇸 Сርፕски (Serbian)",
    bs: "🇧🇦 Bosanski (Bosnian)",
    sq: "🇦🇱 Shqip (Albanian)",
    ca: "🇪🇸 Català (Catalan)",
    eu: "🇪🇸 Euskara (Basque)",
    gl: "🇪🇸 Galego (Galician)",
    cy: "🏴󠁧󠁢󠁷󠁬󠁳󠁿 Cymraeg (Welsh)",
    is: "🇮🇸 Íslenska (Icelandic)",
    lv: "🇱🇻 Latviešu (Latvian)",
    lt: "🇱🇹 Lietuvių (Lithuanian)",
    et: "🇪🇪 Eesti (Estonian)",
    la: "🇻🇦 Latina (Latin)",

    // Asian & Middle East
    vi: "🇻🇳 Tiếng Việt (Vietnamese)",
    th: "🇹🇭 ภาษาไทย (Thai)",
    id: "🇮🇩 Bahasa Indonesia (Indonesian)",
    ms: "🇲🇾 Bahasa Melayu (Malay)",
    tl: "🇵🇭 Tagalog (Filipino)",
    fil: "🇵🇭 Filipino",
    iw: "🇮🇱 עברית (Hebrew)",
    ur: "🇵🇰 اردو (Urdu)",
    bn: "🇧🇩 বাংলা (Bengali)",
    ta: "🇮🇳 தமிழ் (Tamil)",
    te: "🇮🇳 తెలుగు (Telugu)",
    ml: "🇮🇳 മലയാളം (Malayalam)",
    kn: "🇮🇳 ಕನ್ನಡ (Kannada)",
    gu: "🇮🇳 ગુજરાતી (Gujarati)",
    pa: "🇮🇳 ਪੰਜਾਬੀ (Punjabi)",
    mr: "🇮🇳 मराठी (Marathi)",
    my: "🇲🇲 ဗမာစာ (Burmese)",
    km: "🇰🇭 ភាសាខ្មែរ (Khmer)",
    ne: "🇳🇵 नेपाली (Nepali)",
    si: "🇱🇰 සිංහල (Sinhala)",
    jw: "🇮🇩 Basa Jawa (Javanese)",
    su: "🇮🇩 Basa Sunda (Sundanese)"
};

// 1. Language Auto-Detection
function detectLanguage(text) {
    if (!text || !text.trim()) return "am";

    if (/[\u1200-\u137F\u1380-\u139F\u2D80-\u2DDF]/.test(text)) return "am";
    if (/[\u0600-\u06FF\u0750-\u077F]/.test(text)) return "ar";
    if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";
    if (/[\u3040-\u30FF]/.test(text)) return "ja";
    if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
    if (/[\u0400-\u04FF]/.test(text)) return "ru";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    if (/[\u0370-\u03FF]/.test(text)) return "el";
    if (/[\u0590-\u05FF]/.test(text)) return "iw";
    if (/[\u0980-\u09FF]/.test(text)) return "bn";
    if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
    if (/[\u0C00-\u0C7F]/.test(text)) return "te";
    if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
    if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
    if (/[\u0E00-\u0E7F]/.test(text)) return "th";
    if (/[\u1780-\u17FF]/.test(text)) return "km";
    if (/[\u1000-\u109F]/.test(text)) return "my";

    return "en-US";
}

// Synchronize Active Pill with Selected Language
function syncActivePill(langCode) {
    langPills.forEach(pill => {
        if (pill.getAttribute("data-lang") === langCode) {
            pill.classList.add("active");
        } else {
            pill.classList.remove("active");
        }
    });
}

// Update character & word count & language badge
function updateStats() {
    const text = textInput.value;
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const estSec = Math.max(1, Math.round((words / 140) * 60));

    charWordCount.textContent = `${words} ቃላት | ${chars} ፊደላት`;
    readingTime.textContent = text.trim() ? `የማንበቢያ ጊዜ: ~${estSec} ሰከንድ` : "የማንበቢያ ጊዜ: ~0 ሰከንድ";

    const currentVal = languageSelect.value;

    if (currentVal === "auto") {
        const detected = detectLanguage(text);
        const name = langNames[detected] || detected.toUpperCase();
        detectedLangBadge.textContent = `ቋንቋ: ${name} (በራስ-ሰር)`;
        syncActivePill("auto");
        if (customLangContainer) customLangContainer.style.display = "none";
    } else if (currentVal === "custom") {
        if (customLangContainer) customLangContainer.style.display = "flex";
        detectedLangBadge.textContent = `ቋንቋ: የራስዎ ምርጫ (Custom Code)`;
    } else {
        if (customLangContainer) customLangContainer.style.display = "none";
        const name = langNames[currentVal] || currentVal.toUpperCase();
        detectedLangBadge.textContent = `ቋንቋ: ${name}`;
        syncActivePill(currentVal);
    }
}

textInput.addEventListener("input", updateStats);

languageSelect.addEventListener("change", () => {
    updateStats();
    if (languageSelect.value === "custom") {
        customLangInput.focus();
        showToast("እባክዎ የቋንቋ ኮድ ያስገቡ (e.g. ti, om, so)");
    } else {
        showToast(`ቋንቋ ተቀይሯል: ${langNames[languageSelect.value] || languageSelect.value}`);
    }
});

// Custom Language Code Handler
if (applyCustomLang && customLangInput) {
    const handleApplyCustom = () => {
        const code = customLangInput.value.trim().toLowerCase();
        if (!code) {
            showToast("እባክዎ ትክክለኛ የቋንቋ ኮድ ያስገቡ!");
            return;
        }

        let existingOpt = Array.from(languageSelect.options).find(o => o.value === code);
        if (!existingOpt) {
            existingOpt = document.createElement("option");
            existingOpt.value = code;
            existingOpt.textContent = `🌐 Custom: ${code.toUpperCase()}`;
            languageSelect.appendChild(existingOpt);
        }

        languageSelect.value = code;
        langNames[code] = `🌐 Custom (${code.toUpperCase()})`;
        updateStats();
        showToast(`የተመረጠ የቋንቋ ኮድ: ${code.toUpperCase()}`);
    };

    applyCustomLang.addEventListener("click", handleApplyCustom);
    customLangInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleApplyCustom();
    });
}

// Quick Language Pills Click Handler
langPills.forEach(pill => {
    pill.addEventListener("click", () => {
        const lang = pill.getAttribute("data-lang");
        languageSelect.value = lang;
        syncActivePill(lang);
        updateStats();
        showToast(`${pill.textContent.trim()} ተመርጧል!`);
    });
});

// Fast Instant Language Search Filter
if (languageSearch) {
    languageSearch.addEventListener("input", (e) => {
        const query = e.target.value.toLowerCase().trim();
        if (!query) return;

        const options = Array.from(languageSelect.options);
        const match = options.find(opt => 
            opt.text.toLowerCase().includes(query) || 
            opt.value.toLowerCase().startsWith(query)
        );

        if (match) {
            languageSelect.value = match.value;
            syncActivePill(match.value);
            updateStats();
        }
    });
}

// 2. Voice Typing (Speech-to-Text) Feature
if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        isListening = true;
        micBtn.classList.add("listening");
        micBtnText.textContent = "Listening...";
        showToast("ድምፅዎን ያዳምጣል፣ ይናገሩ... (Speak now)");
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        textInput.value = textInput.value ? textInput.value + " " + transcript : transcript;
        updateStats();
        showToast("ድምፅዎ ወደ ፅሁፍ ተቀይሯል!");
    };

    recognition.onerror = () => {
        isListening = false;
        micBtn.classList.remove("listening");
        micBtnText.textContent = "Voice Typing";
    };

    recognition.onend = () => {
        isListening = false;
        micBtn.classList.remove("listening");
        micBtnText.textContent = "Voice Typing";
    };

    micBtn.addEventListener("click", () => {
        if (isListening) {
            recognition.stop();
        } else {
            let lang = languageSelect.value;
            if (lang === "am") recognition.lang = "am-ET";
            else if (lang.startsWith("en")) recognition.lang = "en-US";
            else if (lang.startsWith("ar")) recognition.lang = "ar-SA";
            else if (lang.startsWith("fr")) recognition.lang = "fr-FR";
            else if (lang.startsWith("es")) recognition.lang = "es-ES";
            else recognition.lang = lang;

            try {
                recognition.start();
            } catch {
                recognition.stop();
            }
        }
    });
} else {
    if (micBtn) {
        micBtn.addEventListener("click", () => {
            showToast("ብሮውዘርዎ Voice Typing አይደግፍም (Chrome/Edge ይመከራል)");
        });
    }
}

// 3. File Upload & Drag-and-Drop Handler
if (uploadBtn && fileInput) {
    uploadBtn.addEventListener("click", () => fileInput.click());

    fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) {
            readFileContent(file);
        }
    });
}

function readFileContent(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        textInput.value = e.target.result;
        updateStats();
        showToast(`ፋይሉ ተጭኗል፦ ${file.name}`);
    };
    reader.onerror = () => {
        showToast("ፋይሉን ማንበብ አልተቻለም!");
    };
    reader.readAsText(file);
}

// Drag & Drop onto Text Input Area
if (dropZone) {
    ["dragenter", "dragover"].forEach(event => {
        dropZone.addEventListener(event, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.add("dragover");
        });
    });

    ["dragleave", "drop"].forEach(event => {
        dropZone.addEventListener(event, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.remove("dragover");
        });
    });

    dropZone.addEventListener("drop", (e) => {
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            readFileContent(files[0]);
        }
    });
}

// 4. Font Size Controls (A- / A+)
if (fontDecreaseBtn && fontIncreaseBtn) {
    fontDecreaseBtn.addEventListener("click", () => {
        if (currentFontSize > 12) {
            currentFontSize -= 2;
            textInput.style.fontSize = `${currentFontSize}px`;
            showToast(`የፊደል መጠን፦ ${currentFontSize}px`);
        }
    });

    fontIncreaseBtn.addEventListener("click", () => {
        if (currentFontSize < 26) {
            currentFontSize += 2;
            textInput.style.fontSize = `${currentFontSize}px`;
            showToast(`የፊደል መጠን፦ ${currentFontSize}px`);
        }
    });
}

// 5. Dark / Light Theme Switcher
if (themeToggle) {
    // Check saved theme
    const savedTheme = localStorage.getItem("yimen_tts_theme");
    if (savedTheme === "light") {
        document.body.classList.add("light-theme");
        themeIcon.textContent = "🌙";
        themeText.textContent = "Dark Mode";
    }

    themeToggle.addEventListener("click", () => {
        const isLight = document.body.classList.toggle("light-theme");
        if (isLight) {
            themeIcon.textContent = "🌙";
            themeText.textContent = "Dark Mode";
            localStorage.setItem("yimen_tts_theme", "light");
            showToast("ወደ Light Theme ተቀይሯል ☀️");
        } else {
            themeIcon.textContent = "☀️";
            themeText.textContent = "Light Mode";
            localStorage.setItem("yimen_tts_theme", "dark");
            showToast("ወደ Dark Theme ተቀይሯል 🌙");
        }
    });
}

// 6. Loop / Repeat Mode Handler
if (loopBtn) {
    loopBtn.addEventListener("click", () => {
        isLooping = !isLooping;
        if (isLooping) {
            loopBtn.classList.add("active");
            loopBtnText.textContent = "Loop: On";
            showToast("የድገም ሁነታ በርቷል (Loop Enabled) 🔁");
        } else {
            loopBtn.classList.remove("active");
            loopBtnText.textContent = "Loop: Off";
            showToast("የድገም ሁነታ ጠፍቷል (Loop Disabled)");
        }
    });
}

// 7. Browser Web Speech API Voice Initialization
function populateVoiceList() {
    if (!("speechSynthesis" in window)) return;
    availableVoices = window.speechSynthesis.getVoices();
    voiceSelect.innerHTML = "";

    const defaultOpt = document.createElement("option");
    defaultOpt.value = "natural";
    defaultOpt.textContent = "✨ ተፈጥሯዊ የኦንላይን ድምፅ (Natural Cloud Voice)";
    voiceSelect.appendChild(defaultOpt);

    availableVoices.forEach((voice, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = `💻 ${voice.name} (${voice.lang})`;
        voiceSelect.appendChild(option);
    });
}

if ("speechSynthesis" in window) {
    populateVoiceList();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = populateVoiceList;
    }
}

// Sliders listeners
rateSlider.addEventListener("input", (e) => {
    rateVal.textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
    if (currentAudio) {
        currentAudio.playbackRate = parseFloat(e.target.value);
    }
});

pitchSlider.addEventListener("input", (e) => {
    pitchVal.textContent = parseFloat(e.target.value).toFixed(1);
});

if (volumeSlider) {
    volumeSlider.addEventListener("input", (e) => {
        const vol = parseFloat(e.target.value);
        volumeVal.textContent = `${Math.round(vol * 100)}%`;
        if (currentAudio) {
            currentAudio.volume = vol;
        }
    });
}

// Toast notification helper
function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => {
        toast.classList.remove("show");
    }, 2200);
}

// Copy button
copyBtn.addEventListener("click", async () => {
    if (!textInput.value.trim()) {
        showToast("የሚገለበጥ ፅሁፍ የለም!");
        return;
    }
    try {
        await navigator.clipboard.writeText(textInput.value);
        showToast("ፅሁፉ ተገልብጧል (Copied)!");
    } catch {
        textInput.select();
        document.execCommand("copy");
        showToast("ፅሁፉ ተገልብጧል (Copied)!");
    }
});

// Clear button
clearBtn.addEventListener("click", () => {
    stopPlayback();
    textInput.value = "";
    updateStats();
    showToast("ፅሁፉ ፀድቷል (Cleared)!");
});

// 8. Text Chunking for smooth playback
function splitTextIntoChunks(text, maxLen = 160) {
    const regex = /([^።፤፣\n.!?]+[።፤፣\n.!?]*)/g;
    const matches = text.match(regex) || [text];
    const chunks = [];

    matches.forEach(item => {
        const trimmed = item.trim();
        if (!trimmed) return;

        if (trimmed.length <= maxLen) {
            chunks.push(trimmed);
        } else {
            const words = trimmed.split(/\s+/);
            let current = "";
            words.forEach(w => {
                if ((current + " " + w).length <= maxLen) {
                    current = current ? current + " " + w : w;
                } else {
                    if (current) chunks.push(current);
                    current = w;
                }
            });
            if (current) chunks.push(current);
        }
    });

    return chunks.length ? chunks : [text];
}

// 9. Playback Handlers
function setSpeakingUI(active, label = "በማንበብ ላይ ነው (Speaking...)") {
    isPlaying = active;
    if (active) {
        waveform.classList.add("playing");
        statusText.textContent = label;
        listenBtnText.textContent = "Speaking...";
        pauseBtnText.textContent = "Pause";
    } else {
        waveform.classList.remove("playing");
        statusText.textContent = isLooping ? "በድጋሚ ይጀምራል (Looping...)" : "ለመስማት ዝግጁ ነው (Ready)";
        listenBtnText.textContent = "Listen / አዳምጥ";
        pauseBtnText.textContent = "Pause";
        isPaused = false;
    }
}

// Play Online TTS Chunk Queue
function playAudioQueue(chunks, langCode) {
    if (chunks.length === 0) {
        if (isLooping && isPlaying) {
            setTimeout(() => {
                if (isLooping && isPlaying) {
                    const text = textInput.value.trim();
                    if (text) {
                        playAudioQueue(splitTextIntoChunks(text), langCode);
                    }
                }
            }, 600);
            return;
        }
        setSpeakingUI(false);
        return;
    }

    const chunk = chunks.shift();
    const encoded = encodeURIComponent(chunk);
    const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${langCode}&q=${encoded}`;

    currentAudio = new Audio(audioUrl);
    currentAudio.playbackRate = parseFloat(rateSlider.value);
    if (volumeSlider) currentAudio.volume = parseFloat(volumeSlider.value);

    currentAudio.onplay = () => {
        setSpeakingUI(true, `በማንበብ ላይ ነው: ${langNames[langCode] || langCode}`);
    };

    currentAudio.onended = () => {
        if (chunks.length > 0 && isPlaying) {
            playAudioQueue(chunks, langCode);
        } else {
            if (isLooping && isPlaying) {
                setTimeout(() => {
                    if (isLooping && isPlaying) {
                        const text = textInput.value.trim();
                        if (text) playAudioQueue(splitTextIntoChunks(text), langCode);
                    }
                }, 600);
            } else {
                setSpeakingUI(false);
            }
        }
    };

    currentAudio.onerror = () => {
        fallbackBrowserSpeak(chunk, langCode, () => {
            if (chunks.length > 0 && isPlaying) {
                playAudioQueue(chunks, langCode);
            } else {
                if (isLooping && isPlaying) {
                    const text = textInput.value.trim();
                    if (text) playAudioQueue(splitTextIntoChunks(text), langCode);
                } else {
                    setSpeakingUI(false);
                }
            }
        });
    };

    currentAudio.play().catch(err => {
        console.error("Audio playback error:", err);
        setSpeakingUI(false);
    });
}

// Web Speech API fallback
function fallbackBrowserSpeak(text, langCode, onEndCallback) {
    if (!("speechSynthesis" in window)) {
        setSpeakingUI(false);
        showToast("የድምፅ አገልግሎት በብሮውዘርዎ አልተደገፈም!");
        return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = parseFloat(rateSlider.value);
    utterance.pitch = parseFloat(pitchSlider.value);
    if (volumeSlider) utterance.volume = parseFloat(volumeSlider.value);

    if (availableVoices.length > 0) {
        const matched = availableVoices.find(v => v.lang.toLowerCase().startsWith(langCode.toLowerCase()));
        if (matched) utterance.voice = matched;
    }

    utterance.onend = () => {
        if (onEndCallback) onEndCallback();
    };
    utterance.onerror = () => {
        setSpeakingUI(false);
    };

    window.speechSynthesis.speak(utterance);
}

// 10. Recent History Management
function saveToHistory(text, lang) {
    if (!text || text.length < 3) return;
    try {
        let history = JSON.parse(localStorage.getItem("yimen_tts_history") || "[]");
        history = history.filter(item => item.text !== text);
        history.unshift({ text, lang, time: Date.now() });
        if (history.length > 6) history = history.slice(0, 6);
        localStorage.setItem("yimen_tts_history", JSON.stringify(history));
        renderHistory();
    } catch (e) {
        console.error("History save error:", e);
    }
}

function renderHistory() {
    try {
        const history = JSON.parse(localStorage.getItem("yimen_tts_history") || "[]");
        if (history.length === 0) {
            historySection.style.display = "none";
            return;
        }

        historySection.style.display = "block";
        historyChips.innerHTML = "";

        history.forEach(item => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "history-chip";
            chip.title = item.text;
            chip.textContent = item.text.length > 30 ? item.text.slice(0, 30) + "..." : item.text;
            chip.addEventListener("click", () => {
                textInput.value = item.text;
                if (item.lang && languageSelect.querySelector(`option[value="${item.lang}"]`)) {
                    languageSelect.value = item.lang;
                    syncActivePill(item.lang);
                }
                updateStats();
                showToast("ፅሁፉ ከታሪክ ተመርጧል!");
            });
            historyChips.appendChild(chip);
        });
    } catch {
        historySection.style.display = "none";
    }
}

if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
        localStorage.removeItem("yimen_tts_history");
        renderHistory();
        showToast("የቅርብ ጊዜ ፅሁፎች ታሪክ ፀድቷል!");
    });
}

// 11. Main Play Function
function startPlayback() {
    const text = textInput.value.trim();
    if (!text) {
        textInput.focus();
        showToast("እባክዎ መጀመሪያ ፅሁፍ ያስገቡ!");
        return;
    }

    stopPlayback();

    let lang = languageSelect.value;
    if (lang === "auto") {
        lang = detectLanguage(text);
    } else if (lang === "custom") {
        lang = customLangInput ? customLangInput.value.trim().toLowerCase() : "en";
        if (!lang) lang = "en";
    }

    saveToHistory(text, lang);

    const chosenVoiceVal = voiceSelect.value;
    if (chosenVoiceVal !== "natural" && availableVoices[chosenVoiceVal]) {
        currentEngine = "browser";
        setSpeakingUI(true, `በማንበብ ላይ ነው (System Voice)`);
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = availableVoices[chosenVoiceVal];
        utterance.rate = parseFloat(rateSlider.value);
        utterance.pitch = parseFloat(pitchSlider.value);
        if (volumeSlider) utterance.volume = parseFloat(volumeSlider.value);

        utterance.onend = () => {
            if (isLooping && isPlaying) {
                setTimeout(startPlayback, 600);
            } else {
                setSpeakingUI(false);
            }
        };
        utterance.onerror = () => setSpeakingUI(false);

        window.speechSynthesis.speak(utterance);
        return;
    }

    currentEngine = "cloud";
    const chunks = splitTextIntoChunks(text);
    audioQueue = chunks;
    playAudioQueue(audioQueue, lang);
}

// Stop Playback
function stopPlayback() {
    isPlaying = false;
    isPaused = false;
    audioQueue = [];

    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
    }

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    setSpeakingUI(false);
}

// Pause / Resume Playback
function togglePause() {
    if (!isPlaying && !isPaused) return;

    if (currentEngine === "cloud" && currentAudio) {
        if (!isPaused) {
            currentAudio.pause();
            isPaused = true;
            waveform.classList.remove("playing");
            statusText.textContent = "ለጊዜው ቆሟል (Paused)";
            pauseBtnText.textContent = "Resume / ቀጥል";
        } else {
            currentAudio.play();
            isPaused = false;
            waveform.classList.add("playing");
            statusText.textContent = "በማንበብ ላይ ነው...";
            pauseBtnText.textContent = "Pause";
        }
    } else if (currentEngine === "browser" && "speechSynthesis" in window) {
        if (!isPaused) {
            window.speechSynthesis.pause();
            isPaused = true;
            waveform.classList.remove("playing");
            statusText.textContent = "ለጊዜው ቆሟል (Paused)";
            pauseBtnText.textContent = "Resume / ቀጥል";
        } else {
            window.speechSynthesis.resume();
            isPaused = false;
            waveform.classList.add("playing");
            statusText.textContent = "በማንበብ ላይ ነው...";
            pauseBtnText.textContent = "Pause";
        }
    }
}

// 12. Download MP3 Audio Feature
if (downloadBtn) {
    downloadBtn.addEventListener("click", () => {
        const text = textInput.value.trim();
        if (!text) {
            textInput.focus();
            showToast("እባክዎ መጀመሪያ ፅሁፍ ያስገቡ!");
            return;
        }

        let lang = languageSelect.value;
        if (lang === "auto") lang = detectLanguage(text);
        else if (lang === "custom") lang = customLangInput ? customLangInput.value.trim().toLowerCase() : "en";

        saveToHistory(text, lang);
        showToast("ድምፁ በማውረድ ላይ ነው (Downloading MP3)...");

        const snippet = text.slice(0, 180);
        const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(snippet)}`;

        const a = document.createElement("a");
        a.href = audioUrl;
        a.download = `yimen-speech-${lang}.mp3`;
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });
}

// 13. Keyboard Shortcuts Listener
window.addEventListener("keydown", (e) => {
    // Ctrl + Enter to Play
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        startPlayback();
    }
    // Escape to Stop
    else if (e.key === "Escape") {
        stopPlayback();
    }
});

// Action Button Event Listeners
listenBtn.addEventListener("click", () => {
    if (isPaused) {
        togglePause();
    } else {
        startPlayback();
    }
});

pauseBtn.addEventListener("click", togglePause);
stopBtn.addEventListener("click", stopPlayback);

// Initialize default view & history
updateStats();
renderHistory();
