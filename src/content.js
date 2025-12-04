let keyboardContainer = null;
let currentInput = null;
let isKeyboardVisible = false;
let currentLang = 'ru';
let capsLock = false;
let shift = false;
let keyboardIcon = null;
let layouts = {};
let recognition = null;
let recognitionTimeout = null;
let isRecording = false;
let speechStartPosition = 0;
let lastInterimLength = 0;
let recordingStartTime = 0;
let recordingDuration = 0;
let recordingTimer = null;
let isDarkTheme = true;

let currentWord = '';
let wordSuggestions = [];
let selectedSuggestionIndex = -1;

let isDragging = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

const dictionaries = {
    ru: dictionaryRu || [],
    en: dictionaryEn || []
};

function findWordSuggestions(prefix) {
    if (!prefix || prefix.length === 0) return [];
    
    const dictionary = dictionaries[currentLang] || [];
    const lowerPrefix = prefix.toLowerCase();
    
    return dictionary
        .filter(word => word.toLowerCase().startsWith(lowerPrefix))
        .slice(0, 5)
        .sort((a, b) => a.length - b.length);
}

function getCurrentWord() {
    if (!currentInput || !isValidInputElement(currentInput)) {
        return {
            word: '',
            start: 0,
            end: 0
        };
    }
    
    const value = currentInput.value || '';
    const cursorPos = currentInput.selectionStart || 0;
    
    let start = cursorPos;
    while (start > 0 && /[а-яёa-z]/i.test(value[start - 1])) {
        start--;
    }
    
    let end = cursorPos;
    while (end < value.length && /[а-яёa-z]/i.test(value[end])) {
        end++;
    }
    
    return {
        word: value.slice(start, end),
        start: start,
        end: end
    };
}

function updateWordSuggestions() {
    const wordInfo = getCurrentWord();
    currentWord = wordInfo.word;
    
    if (currentWord.length > 0) {
        wordSuggestions = findWordSuggestions(currentWord);
        selectedSuggestionIndex = -1;
    } else {
        wordSuggestions = [];
        selectedSuggestionIndex = -1;
    }
    
    renderSuggestions();
}

function renderSuggestions() {
    const suggestionsContainer = document.getElementById('suggestions-inline');
    if (!suggestionsContainer) return;

    suggestionsContainer.innerHTML = '';

    if (wordSuggestions.length === 0) {
        return;
    }

    wordSuggestions.forEach((suggestion, index) => {
        const suggestionBtn = document.createElement('button');
        suggestionBtn.className = 'suggestion-btn';
        suggestionBtn.textContent = suggestion;

        if (index === selectedSuggestionIndex) {
            suggestionBtn.classList.add('selected');
        }

        suggestionBtn.addEventListener('mousedown', (e) => {
            e.preventDefault();
        });

        suggestionBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            selectSuggestion(suggestion);
        });

        suggestionsContainer.appendChild(suggestionBtn);
    });
}

function selectSuggestion(suggestion) {
    if (!currentInput || !isValidInputElement(currentInput)) return;

    const wordInfo = getCurrentWord();
    const value = currentInput.value || '';

    const newValue = value.slice(0, wordInfo.start) + suggestion + ' ' + value.slice(wordInfo.end);
    currentInput.value = newValue;

    const newCursorPos = wordInfo.start + suggestion.length + 1;

    currentInput.focus();
    setCaretPosition(currentInput, newCursorPos);

    const inputEvent = new Event('input', { bubbles: true, cancelable: true });
    const changeEvent = new Event('change', { bubbles: true, cancelable: true });

    currentInput.dispatchEvent(inputEvent);
    currentInput.dispatchEvent(changeEvent);

    wordSuggestions = [];
    selectedSuggestionIndex = -1;
    renderSuggestions();

    setTimeout(() => {
        currentInput.focus();
    }, 10);
}

function initLayouts() {
    layouts = {
        ru: {
            normal: [
                ['ё', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
                ['Tab', 'й', 'ц', 'у', 'к', 'е', 'н', 'г', 'ш', 'щ', 'з', 'х', 'ъ', '\\'],
                ['Caps', 'ф', 'ы', 'в', 'а', 'п', 'р', 'о', 'л', 'д', 'ж', 'э', 'Enter'],
                ['Shift', 'я', 'ч', 'с', 'м', 'и', 'т', 'ь', 'б', 'ю', '.', 'Shift'],
                ['Lang', 'Space', 'Mic']
            ],
            shift: [
                ['Ё', '!', '"', '№', ';', '%', ':', '?', '*', '(', ')', '_', '+', 'Backspace'],
                ['Tab', 'Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З', 'Х', 'Ъ', '/'],
                ['Caps', 'Ф', 'Ы', 'В', 'А', 'П', 'Р', 'О', 'Л', 'Д', 'Ж', 'Э', 'Enter'],
                ['Shift', 'Я', 'Ч', 'С', 'М', 'И', 'Т', 'Ь', 'Б', 'Ю', ',', 'Shift'],
                ['Lang', 'Space', 'Mic']
            ]
        },
        en: {
            normal: [
                ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
                ['Tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
                ['Caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'Enter'],
                ['Shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'Shift'],
                ['Lang', 'Space', 'Mic']
            ],
            shift: [
                ['~', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', 'Backspace'],
                ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '{', '}', '|'],
                ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':', '"', 'Enter'],
                ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '<', '>', '?', 'Shift'],
                ['Lang', 'Space', 'Mic']
            ]
        }
    };
}

function renderKeyboard() {
    const layout = document.getElementById('keyboard-layout');
    if (!layout) return;
    
    layout.innerHTML = '';
    
    const currentLayout = (shift && !capsLock) ? layouts[currentLang].shift : layouts[currentLang].normal;
    const displayLayout = capsLock ? layouts[currentLang].shift : currentLayout;
    
    displayLayout.forEach(row => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'keyboard-row';
        
        row.forEach(key => {
            const keyBtn = document.createElement('button');
            keyBtn.className = 'keyboard-key';
            if (key === 'Caps') {
                keyBtn.textContent = 'CAPS';
                keyBtn.className += ' special-key';
                if (capsLock) keyBtn.classList.add('active');
            } else if (key === 'Space') {
                keyBtn.className += ' space-key';
                keyBtn.textContent = '';
            } else if (key === 'Lang') {
                keyBtn.className += ' lang-key';
                keyBtn.textContent = currentLang.toUpperCase();
            } else if (key === 'Mic') {
                keyBtn.className += ' mic-key';
                if (isRecording) {
                    keyBtn.textContent = '⏹️';
                    keyBtn.classList.add('recording');
                } else {
                    keyBtn.textContent = '🎤';
                }
            } else if (["Shift", "Tab", "Enter", "Backspace"].includes(key)) {
                keyBtn.className += ' special-key';
                switch (key) {
                    case 'Backspace': keyBtn.textContent = '⌫'; break;
                    case 'Enter': keyBtn.textContent = '↵'; break;
                    case 'Tab': keyBtn.textContent = '⇥'; break;
                    case 'Shift': keyBtn.textContent = '⇧'; break;
                }
                if (key === 'Shift' && shift) keyBtn.classList.add('active');
            } else {
                keyBtn.textContent = key;
            }
            keyBtn.addEventListener('mousedown', (e) => {
                e.preventDefault();
                handleKeyClick(key);
            });
            rowDiv.appendChild(keyBtn);
        });
        layout.appendChild(rowDiv);
    });
}

function createKeyboard() {
    if (keyboardContainer) return;
    
    initLayouts();
    
    keyboardContainer = document.createElement('div');
    keyboardContainer.id = 'virtual-keyboard-container';
    keyboardContainer.innerHTML = `
        <div class="virtual-keyboard">
            <div class="keyboard-header" id="keyboard-header-drag">
                <div class="keyboard-header-left">
                    <span class="keyboard-drag-handle" title="Перетащить клавиатуру">⋮⋮</span>
                    <span class="keyboard-title">Виртуальная клавиатура</span>
                    <div class="keyboard-suggestions-inline" id="suggestions-inline"></div>
                </div>
                <div class="keyboard-header-buttons">
                    <button class="keyboard-theme-toggle" title="Переключить тему">☀️</button>
                    <button class="keyboard-close">×</button>
                </div>
            </div>
            <div class="keyboard-layout" id="keyboard-layout"></div>
        </div>
    `;
    
    document.body.appendChild(keyboardContainer);

    const closeBtn = keyboardContainer.querySelector('.keyboard-close');
    closeBtn.addEventListener('click', hideKeyboard);

    const themeBtn = keyboardContainer.querySelector('.keyboard-theme-toggle');
    themeBtn.addEventListener('click', toggleTheme);

    keyboardContainer.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    const headerDrag = keyboardContainer.querySelector('#keyboard-header-drag');
    const dragHandle = keyboardContainer.querySelector('.keyboard-drag-handle');

    headerDrag.addEventListener('mousedown', startDrag);
    dragHandle.addEventListener('mousedown', startDrag);

    renderKeyboard();
}

function startDrag(e) {
    const target = e.target;

    if (target.classList.contains('keyboard-close') ||
        target.classList.contains('keyboard-theme-toggle') ||
        target.classList.contains('suggestion-btn') ||
        target.closest('.keyboard-key')) {
        return;
    }

    isDragging = true;
    const keyboard = keyboardContainer.querySelector('.virtual-keyboard');
    keyboard.style.cursor = 'grabbing';

    const rect = keyboardContainer.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;

    e.preventDefault();
    e.stopPropagation();

    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', stopDrag);
}

function drag(e) {
    if (!isDragging) return;

    let newX = e.clientX - dragOffsetX;
    let newY = e.clientY - dragOffsetY;

    const maxX = window.innerWidth - keyboardContainer.offsetWidth;
    const maxY = window.innerHeight - keyboardContainer.offsetHeight;

    newX = Math.max(0, Math.min(newX, maxX));
    newY = Math.max(0, Math.min(newY, maxY));

    keyboardContainer.style.left = newX + 'px';
    keyboardContainer.style.top = newY + 'px';
    keyboardContainer.style.bottom = 'auto';
    keyboardContainer.style.right = 'auto';

    e.preventDefault();
}

function stopDrag() {
    if (!isDragging) return;

    isDragging = false;
    const keyboard = keyboardContainer.querySelector('.virtual-keyboard');
    keyboard.style.cursor = '';

    const position = {
        left: keyboardContainer.style.left,
        top: keyboardContainer.style.top,
        isDragged: true
    };
    localStorage.setItem('virtualKeyboardPosition', JSON.stringify(position));

    document.removeEventListener('mousemove', drag);
    document.removeEventListener('mouseup', stopDrag);
}

function toggleTheme() {
    isDarkTheme = !isDarkTheme;
    const keyboard = keyboardContainer.querySelector('.virtual-keyboard');
    const themeBtn = keyboardContainer.querySelector('.keyboard-theme-toggle');

    if (isDarkTheme) {
        keyboard.classList.remove('light-theme');
        themeBtn.textContent = '☀️';
        themeBtn.title = 'Переключить на светлую тему';
    } else {
        keyboard.classList.add('light-theme');
        themeBtn.textContent = '🌙';
        themeBtn.title = 'Переключить на темную тему';
    }
}



function showKeyboard() {
    currentInput = document.activeElement;

    if (!keyboardContainer) {
        createKeyboard();
    }

    const keyboard = keyboardContainer.querySelector('.virtual-keyboard');
    if (!isDarkTheme) {
        keyboard.classList.add('light-theme');
    }

    renderKeyboard();
    keyboardContainer.style.display = 'block';
    isKeyboardVisible = true;

    try {
        const savedPosition = localStorage.getItem('virtualKeyboardPosition');
        if (savedPosition) {
            const position = JSON.parse(savedPosition);
            if (position.isDragged && position.left && position.top) {
                keyboardContainer.style.left = position.left;
                keyboardContainer.style.top = position.top;
                keyboardContainer.style.bottom = 'auto';
                keyboardContainer.style.right = 'auto';
            } else {
                keyboardContainer.style.left = '0';
                keyboardContainer.style.right = '0';
                keyboardContainer.style.bottom = '0';
                keyboardContainer.style.top = 'auto';
            }
        } else {
            keyboardContainer.style.left = '0';
            keyboardContainer.style.right = '0';
            keyboardContainer.style.bottom = '0';
            keyboardContainer.style.top = 'auto';
        }
    } catch (e) {
        keyboardContainer.style.left = '0';
        keyboardContainer.style.right = '0';
        keyboardContainer.style.bottom = '0';
        keyboardContainer.style.top = 'auto';
    }

    if (keyboardIcon) {
        keyboardIcon.classList.add('active');
    }

    setTimeout(() => {
        updateWordSuggestions();
    }, 100);
}

function hideKeyboard() {
    if (keyboardContainer) {
        keyboardContainer.style.display = 'none';
    }
    isKeyboardVisible = false;
    
    if (keyboardIcon) {
        keyboardIcon.classList.remove('active');
    }
}

function handleKeyClick(key) {
    const activeElement = document.activeElement;
    
    if (isValidInputElement(activeElement)) {
        currentInput = activeElement;
    } else if (!currentInput || !isValidInputElement(currentInput)) {
        currentInput = document.activeElement;
        if (!isValidInputElement(currentInput)) return;
    }
    
    currentInput.focus();
    
    const value = currentInput.value || '';
    let start = currentInput.selectionStart || 0;
    let end = currentInput.selectionEnd || 0;
    
    switch (key) {
        case 'Backspace':
            if (end > start) {
                currentInput.value = value.slice(0, start) + value.slice(end);
                setCaretPosition(currentInput, start);
            } else if (start > 0) {
                currentInput.value = value.slice(0, start - 1) + value.slice(start);
                setCaretPosition(currentInput, start - 1);
            }
            break;
        case 'Tab':
            if (currentInput.tagName === 'TEXTAREA') {
                currentInput.value = value.slice(0, start) + '\t' + value.slice(end);
                setCaretPosition(currentInput, start + 1);
            }
            break;
        case 'Enter':
            if (currentInput.tagName === 'TEXTAREA') {
                currentInput.value = value.slice(0, start) + '\n' + value.slice(end);
                setCaretPosition(currentInput, start + 1);
            }
            break;
        case 'Caps':
            capsLock = !capsLock;
            renderKeyboard();
            return;
        case 'Shift':
            shift = !shift;
            renderKeyboard();
            return;
        case 'Lang':
            currentLang = currentLang === 'ru' ? 'en' : 'ru';
            renderKeyboard();
            updateWordSuggestions();
            return;
        case 'Space':
            currentInput.value = value.slice(0, start) + ' ' + value.slice(end);
            setCaretPosition(currentInput, start + 1);
            break;
        case 'Mic':
            toggleSpeechRecognition();
            return;
        default:
            const actualKey = getActualKey(key);
            currentInput.value = value.slice(0, start) + actualKey + value.slice(end);
            setCaretPosition(currentInput, start + actualKey.length);
            if (shift && !capsLock) {
                shift = false;
                renderKeyboard();
            }
            break;
    }
    
    currentInput.dispatchEvent(new Event('input', { bubbles: true }));
    currentInput.dispatchEvent(new Event('change', { bubbles: true }));
    
    setTimeout(() => {
        updateWordSuggestions();
    }, 50);
}

function setCaretPosition(input, pos) {
    try {
        if (input.setSelectionRange) {
            input.setSelectionRange(pos, pos);
        }
    } catch (e) {}
}

function getActualKey(displayKey) {
    if (['Backspace', 'Tab', 'Caps', 'Enter', 'Shift', 'Lang', 'Space', 'Mic'].includes(displayKey)) {
        return displayKey;
    }
    
    const normalLayout = layouts[currentLang].normal;
    const shiftLayout = layouts[currentLang].shift;
    
    for (let i = 0; i < normalLayout.length; i++) {
        for (let j = 0; j < normalLayout[i].length; j++) {
            if (shiftLayout[i][j] === displayKey) {
                return displayKey;
            }
            if (normalLayout[i][j] === displayKey) {
                if (capsLock && /[а-яёa-z]/i.test(displayKey)) {
                    return shiftLayout[i][j];
                }
                return displayKey;
            }
        }
    }
    
    return displayKey;
}

function isValidInputElement(element) {
    if (!element || (element.tagName !== 'INPUT' && element.tagName !== 'TEXTAREA')) {
        return false;
    }
    
    const excludedTypes = ['file', 'radio', 'checkbox', 'submit', 'button', 'reset', 'image'];
    
    if (element.tagName === 'INPUT' && excludedTypes.includes(element.type)) {
        return false;
    }
    
    if (element.disabled || element.readOnly) {
        return false;
    }
    
    return true;
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isKeyboardVisible) {
        hideKeyboard();
    }
    
    if (isKeyboardVisible && wordSuggestions.length > 0) {
        if (e.key === 'ArrowLeft' && e.ctrlKey) {
            e.preventDefault();
            selectedSuggestionIndex = Math.max(-1, selectedSuggestionIndex - 1);
            renderSuggestions();
        } else if (e.key === 'ArrowRight' && e.ctrlKey) {
            e.preventDefault();
            selectedSuggestionIndex = Math.min(wordSuggestions.length - 1, selectedSuggestionIndex + 1);
            renderSuggestions();
        } else if (e.key === 'Enter' && e.ctrlKey && selectedSuggestionIndex >= 0) {
            e.preventDefault();
            selectSuggestion(wordSuggestions[selectedSuggestionIndex]);
        }
    }
});

document.addEventListener('input', (e) => {
    if (isValidInputElement(e.target) && isKeyboardVisible) {
        setTimeout(() => {
            currentInput = e.target;
            updateWordSuggestions();
        }, 50);
    }
});

document.addEventListener('click', (e) => {
    if (isValidInputElement(e.target) && isKeyboardVisible) {
        setTimeout(() => {
            currentInput = e.target;
            updateWordSuggestions();
        }, 50);
    }
});

document.addEventListener('focus', (e) => {
    if (isValidInputElement(e.target) && isKeyboardVisible) {
        setTimeout(() => {
            currentInput = e.target;
            updateWordSuggestions();
        }, 50);
    }
}, true);

document.addEventListener('focusin', (e) => {
    if (isValidInputElement(e.target) && isKeyboardVisible) {
        currentInput = e.target;
        updateWordSuggestions();
    }
});

function createIcon() {
    if (keyboardIcon && document.body.contains(keyboardIcon)) return;
    
    if (keyboardIcon) {
        keyboardIcon.remove();
        keyboardIcon = null;
    }
    
    if (!document.body) return;
    
    keyboardIcon = document.createElement('div');
    keyboardIcon.className = 'virtual-keyboard-icon';
    keyboardIcon.innerHTML = '⌨';
    keyboardIcon.title = 'Виртуальная клавиатура';
    keyboardIcon.style.cssText = `
        position: fixed !important;
        bottom: 20px !important;
        right: 20px !important;
        width: 100px !important;
        height: 100px !important;
        background: linear-gradient(135deg, #1a1a2e 0%, #0f0f1e 100%) !important;
        border: 2px solid rgba(255, 255, 255, 0.1) !important;
        border-radius: 50% !important;
        color: white !important;
        font-size: 48px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5) !important;
        z-index: 999999 !important;
        transition: all 0.3s ease !important;
        user-select: none !important;
        visibility: visible !important;
        opacity: 1 !important;
    `;

    keyboardIcon.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isKeyboardVisible) {
            hideKeyboard();
        } else {
            showKeyboard();
        }
    });

    document.body.appendChild(keyboardIcon);
    
    setTimeout(() => {
        if (keyboardIcon && !document.body.contains(keyboardIcon)) {
            document.body.appendChild(keyboardIcon);
        }
    }, 100);
}

function initKeyboard() {
    createIcon();
    
    const observer = new MutationObserver((mutations) => {
        if (!keyboardIcon || !document.body.contains(keyboardIcon)) {
            createIcon();
        }
        
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) {
                        const inputs = node.querySelectorAll ? node.querySelectorAll('input, textarea') : [];
                        if (inputs.length > 0 || (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA')) {
                            if (!keyboardIcon || !document.body.contains(keyboardIcon)) {
                                createIcon();
                            }
                        }
                    }
                });
            }
        });
    });
    
    if (document.body) {
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    
    const intervals = [500, 1000, 2000, 3000, 5000, 7000, 10000];
    intervals.forEach(delay => {
        setTimeout(() => {
            if (!keyboardIcon || !document.body.contains(keyboardIcon)) {
                createIcon();
            }
        }, delay);
    });
    
    const forceCreateIcon = () => {
        if (!keyboardIcon || !document.body.contains(keyboardIcon)) {
            createIcon();
        }
        setTimeout(forceCreateIcon, 5000);
    };
    
    setTimeout(forceCreateIcon, 1000);
    
    setInterval(() => {
        if (!keyboardIcon || !document.body.contains(keyboardIcon)) {
            createIcon();
        }
    }, 2000);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(initKeyboard, 100);
    });
} else {
    setTimeout(initKeyboard, 100);
}

window.addEventListener('load', () => {
    setTimeout(() => {
        if (!keyboardIcon && document.body) {
            createIcon();
        }
    }, 500);
});

const checkTildaLoad = () => {
    const allRecords = document.getElementById('allrecords');
    const tildaMarkers = document.querySelectorAll('[data-tilda-project-id], .t-records, [class*="t-"], [id*="t-"]');
    
    if ((allRecords && allRecords.children.length > 0) || tildaMarkers.length > 0) {
        setTimeout(() => {
            createIcon();
        }, 100);
        
        setTimeout(() => {
            createIcon();
        }, 500);
        
        setTimeout(() => {
            createIcon();
        }, 1000);
        
        setTimeout(() => {
            createIcon();
        }, 2000);
    }
    
    if (document.readyState !== 'complete') {
        setTimeout(checkTildaLoad, 500);
    }
};

if (document.querySelector('[data-tilda-project-id]') || 
    document.querySelector('.t-records') ||
    document.querySelector('[class*="t-"]') ||
    window.location.hostname.includes('tilda') ||
    document.documentElement.innerHTML.includes('tilda')) {
    
    checkTildaLoad();
    setTimeout(checkTildaLoad, 1000);
    setTimeout(checkTildaLoad, 3000);
    setTimeout(checkTildaLoad, 5000);
}

setTimeout(() => {
    createIcon();
}, 2000);

setTimeout(() => {
    createIcon();
}, 5000);

setTimeout(() => {
    createIcon();
}, 10000);

setInterval(() => {
    if (document.body && (!keyboardIcon || !document.body.contains(keyboardIcon))) {
        createIcon();
    }
}, 3000);

let currentUrl = location.href;
setInterval(() => {
    if (currentUrl !== location.href) {
        currentUrl = location.href;
        setTimeout(createIcon, 500);
        setTimeout(createIcon, 1500);
        setTimeout(createIcon, 3000);
    }
}, 1000);

['click', 'scroll', 'resize', 'focus', 'keydown'].forEach(eventType => {
    document.addEventListener(eventType, () => {
        if (!keyboardIcon || !document.body.contains(keyboardIcon)) {
            createIcon();
        }
    }, { passive: true });
});

window.addEventListener('focus', () => {
    setTimeout(createIcon, 100);
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        setTimeout(createIcon, 100);
    }
});

function initSpeechRecognition() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        return;
    }
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = currentLang === 'ru' ? 'ru-RU' : 'en-US';
    
    if (recognition.maxAlternatives !== undefined) {
        recognition.maxAlternatives = 1;
    }
    
    recognition.onstart = function() {
        isRecording = true;
        recordingStartTime = Date.now();
        recordingDuration = 0;
        renderKeyboard();
        startRecordingTimer();
        startSilenceTimer();
        
        if (currentInput && isValidInputElement(currentInput)) {
            speechStartPosition = currentInput.selectionStart || 0;
            lastInterimLength = 0;
        }
    };
    
    recognition.onend = function() {
        if (isRecording) {
            setTimeout(() => {
                if (isRecording && recognition && recognition.state !== 'started') {
                    try {
                        recognition.start();
                    } catch (e) {
                        isRecording = false;
                        recordingDuration = 0;
                        renderKeyboard();
                        clearTimeout(recognitionTimeout);
                        clearInterval(recordingTimer);
                        lastInterimLength = 0;
                    }
                }
            }, 1000);
        } else {
            isRecording = false;
            recordingDuration = 0;
            renderKeyboard();
            clearTimeout(recognitionTimeout);
            clearInterval(recordingTimer);
            lastInterimLength = 0;
        }
    };
    
    recognition.onresult = function(event) {
        if (!currentInput || !isValidInputElement(currentInput)) return;
        
        let finalTranscript = '';
        let interimTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i] && event.results[i][0] && event.results[i][0].transcript) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }
        }
        
        if ((finalTranscript && finalTranscript.trim().length > 0) || 
            (interimTranscript && interimTranscript.trim().length > 0)) {
            resetSilenceTimer();
        }
        
        const value = currentInput.value || '';
        
        if (finalTranscript) {
            const beforeSpeech = value.slice(0, speechStartPosition);
            const afterSpeech = value.slice(speechStartPosition + lastInterimLength);
            
            currentInput.value = beforeSpeech + finalTranscript + ' ' + afterSpeech;
            speechStartPosition = speechStartPosition + finalTranscript.length + 1;
            lastInterimLength = 0;
            setCaretPosition(currentInput, speechStartPosition);
            
            currentInput.dispatchEvent(new Event('input', { bubbles: true }));
            currentInput.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (interimTranscript) {
            const beforeSpeech = value.slice(0, speechStartPosition);
            const afterSpeech = value.slice(speechStartPosition + lastInterimLength);
            
            currentInput.value = beforeSpeech + interimTranscript + afterSpeech;
            lastInterimLength = interimTranscript.length;
            setCaretPosition(currentInput, speechStartPosition + interimTranscript.length);
            
            currentInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
    };
    
    recognition.onerror = function(event) {
        if (event.error === 'network' || event.error === 'no-speech' || event.error === 'audio-capture') {
            setTimeout(() => {
                if (isRecording && recognition && recognition.state !== 'started') {
                    try {
                        recognition.start();
                    } catch (e) {
                        isRecording = false;
                        renderKeyboard();
                        clearTimeout(recognitionTimeout);
                        clearInterval(recordingTimer);
                        lastInterimLength = 0;
                    }
                }
            }, 1000);
        } else {
            isRecording = false;
            renderKeyboard();
            clearTimeout(recognitionTimeout);
            clearInterval(recordingTimer);
            lastInterimLength = 0;
        }
    };
}

function toggleSpeechRecognition() {
    if (!recognition) {
        initSpeechRecognition();
        if (!recognition) return;
    }
    
    if (isRecording) {
        isRecording = false;
        recognition.stop();
        clearTimeout(recognitionTimeout);
        clearInterval(recordingTimer);
        renderKeyboard();
    } else {
        if (!currentInput || !isValidInputElement(currentInput)) {
            currentInput = document.activeElement;
            if (!isValidInputElement(currentInput)) return;
        }
        
        recognition.lang = currentLang === 'ru' ? 'ru-RU' : 'en-US';
        recognition.start();
    }
}

function startRecordingTimer() {
    clearInterval(recordingTimer);
    recordingTimer = setInterval(() => {
        if (isRecording) {
            recordingDuration = Math.floor((Date.now() - recordingStartTime) / 1000);
            renderKeyboard();
            
        }
    }, 1000);
}

function startSilenceTimer() {
    clearTimeout(recognitionTimeout);
    recognitionTimeout = setTimeout(() => {
        if (isRecording && recognition) {
            isRecording = false;
            recognition.stop();
            clearInterval(recordingTimer);
            renderKeyboard();
        }
    }, 15000);
}

function resetSilenceTimer() {
    if (isRecording) {
        clearTimeout(recognitionTimeout);
        startSilenceTimer();
    }
} 