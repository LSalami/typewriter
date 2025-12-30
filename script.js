// Suoni reali della macchina da scrivere (CC0 - BigSoundBank.com)
// Crediti: Joseph SARDIN - Hermes Precisa 305 typewriter
// Usa Web Audio API per latenza minima

let audioCtx = null;
const audioBuffers = { key: null, space: null, bell: null };

// Inizializza Audio Context
function initAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// Carica un file audio come buffer
async function loadAudioBuffer(url) {
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    return await audioCtx.decodeAudioData(arrayBuffer);
}

// Carica tutti i suoni
async function loadSounds() {
    try {
        initAudioContext();
        const [keyBuf, spaceBuf, bellBuf] = await Promise.all([
            loadAudioBuffer('sounds/key.mp3'),
            loadAudioBuffer('sounds/space.mp3'),
            loadAudioBuffer('sounds/bell.mp3')
        ]);
        audioBuffers.key = keyBuf;
        audioBuffers.space = spaceBuf;
        audioBuffers.bell = bellBuf;
        console.log('Suoni caricati!');
    } catch (e) {
        console.error('Errore caricamento suoni:', e);
    }
}

// Riproduce un buffer (latenza zero)
function playBuffer(buffer, volume = 0.7) {
    if (!document.getElementById('sound-toggle').checked) return;
    if (!buffer || !audioCtx) return;

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.95 + Math.random() * 0.1;

    const gain = audioCtx.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(audioCtx.destination);
    source.start(0);
}

function playKeySound() {
    playBuffer(audioBuffers.key, 0.7);
}

function playCarriageReturnSound() {
    playBuffer(audioBuffers.bell, 0.5);
}

function playSpaceSound() {
    playBuffer(audioBuffers.space, 0.7);
}

// Carica suoni al primo click
document.addEventListener('click', () => {
    if (!audioCtx) loadSounds();
}, { once: true });

// Elementi DOM
const textOutput = document.getElementById('text-output');
const textInput = document.getElementById('text-input');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const clearBtn = document.getElementById('clear-btn');
const speedSlider = document.getElementById('speed');
const speedValue = document.getElementById('speed-value');

let isTyping = false;
let typingInterval = null;
let currentText = '';

// Aggiorna visualizzazione velocita
speedSlider.addEventListener('input', () => {
    speedValue.textContent = `${speedSlider.value}ms`;
});

// Elemento riutilizzabile per misurare il testo (ottimizzazione)
const measureSpan = document.createElement('span');
measureSpan.style.cssText = 'visibility:hidden;position:absolute;white-space:pre;pointer-events:none;';
document.body.appendChild(measureSpan);

// Cache per la larghezza massima (ricalcolata solo al resize)
let cachedMaxWidth = 0;
function updateMaxWidth() {
    const paper = document.querySelector('.paper');
    const style = getComputedStyle(paper);
    cachedMaxWidth = paper.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
}
updateMaxWidth();
window.addEventListener('resize', updateMaxWidth);

// Controlla se serve andare a capo (ottimizzato)
function needsLineBreak(nextChar) {
    // Trova il testo della riga corrente
    const lastNewline = currentText.lastIndexOf('\n');
    const currentLine = lastNewline === -1 ? currentText : currentText.slice(lastNewline + 1);

    // Misura la riga corrente + il nuovo carattere
    measureSpan.style.font = getComputedStyle(textOutput).font;
    measureSpan.textContent = currentLine + nextChar;
    const totalWidth = measureSpan.offsetWidth;

    // Margine di sicurezza di 20px
    return totalWidth > (cachedMaxWidth - 20);
}

// Funzione per aggiungere un carattere
function addCharacter(char) {
    const cursor = textOutput.querySelector('.cursor');

    // Controlla se serve andare a capo automaticamente
    if (char !== '\n' && needsLineBreak(char)) {
        // Inserisci prima un ritorno a capo (sincrono)
        playCarriageReturnSound();

        currentText += '\n';

        if (cursor) cursor.remove();
        textOutput.appendChild(document.createTextNode('\n'));
    }

    // Suono appropriato
    if (char === '\n') {
        playCarriageReturnSound();
    } else if (char === ' ') {
        playSpaceSound();
    } else {
        playKeySound();
    }

    currentText += char;

    // Rimuovi il cursore temporaneamente
    const currentCursor = textOutput.querySelector('.cursor');
    if (currentCursor) currentCursor.remove();

    // Aggiungi il carattere
    textOutput.appendChild(document.createTextNode(char));

    // Riaggiungi il cursore
    const newCursor = document.createElement('span');
    newCursor.className = 'cursor';
    textOutput.appendChild(newCursor);

    // Effetto macchia d'inchiostro casuale
    if (Math.random() < 0.03 && char !== ' ' && char !== '\n') {
        createInkSplatter();
    }
}

// Crea macchia d'inchiostro casuale
function createInkSplatter() {
    const paper = document.querySelector('.paper');
    const splatter = document.createElement('div');
    splatter.className = 'ink-splatter';
    splatter.style.left = `${Math.random() * 80 + 10}%`;
    splatter.style.top = `${Math.random() * 80 + 10}%`;
    paper.appendChild(splatter);

    setTimeout(() => splatter.remove(), 5000);
}

// Scrivi testo automaticamente
function startTyping() {
    const text = textInput.value;
    if (!text) return;

    isTyping = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;
    textInput.disabled = true;

    let index = 0;

    function typeNext() {
        if (index < text.length && isTyping) {
            addCharacter(text[index]);
            index++;

            // Variazione casuale nella velocita per sembrare piu naturale
            const baseSpeed = parseInt(speedSlider.value);
            const variation = Math.random() * 40 - 20;
            const delay = Math.max(50, baseSpeed + variation);

            typingInterval = setTimeout(typeNext, delay);
        } else {
            stopTyping();
        }
    }

    typeNext();
}

// Ferma la scrittura
function stopTyping() {
    isTyping = false;
    clearTimeout(typingInterval);
    startBtn.disabled = false;
    stopBtn.disabled = true;
    textInput.disabled = false;
}

// Cancella tutto
function clearText() {
    stopTyping();
    currentText = '';
    textOutput.innerHTML = '<span class="cursor"></span>';
}

// Event listeners per i pulsanti
startBtn.addEventListener('click', startTyping);
stopBtn.addEventListener('click', stopTyping);
clearBtn.addEventListener('click', clearText);

// Scrittura diretta con la tastiera
document.addEventListener('keydown', (e) => {
    // Ignora se si sta scrivendo nella textarea
    if (document.activeElement === textInput) return;

    // Ignora tasti speciali tranne Enter e Backspace
    if (e.key.length > 1 && e.key !== 'Enter' && e.key !== 'Backspace') return;

    e.preventDefault();

    if (e.key === 'Backspace') {
        // Rimuovi l'ultimo carattere
        if (currentText.length > 0) {
            currentText = currentText.slice(0, -1);
            const cursor = textOutput.querySelector('.cursor');
            if (cursor && cursor.previousSibling) {
                cursor.previousSibling.remove();
            }
            playKeySound();
        }
    } else if (e.key === 'Enter') {
        addCharacter('\n');
    } else {
        addCharacter(e.key);
    }
});

// Click sulla pagina per iniziare a scrivere
document.querySelector('.paper').addEventListener('click', () => {
    textInput.blur();
});
