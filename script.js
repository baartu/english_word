let words = [];
let filteredWords = [];
let currentWordIndex = 0;
let currentWord = null;
let currentUser = null;

// Template for new user stats
const defaultStats = {
    xp: 0,
    level: 1,
    wordsMastered: 0,
    streak: 0,
    lastLogin: null,
    progress: {} // { "word": { box: 0, nextReview: 0 } }
};

let userStats = { ...defaultStats };

// POS Mapping for Turkish
const posMap = {
    "noun": "İsim",
    "verb": "Fiil",
    "adjective": "Sıfat",
    "adverb": "Zarf",
    "pronoun": "Zamir",
    "preposition": "Edat",
    "conjunction": "Bağlaç",
    "interjection": "Ünlem",
    "determiner": "Belirteç",
    "article": "Tanımlık"
};

async function init() {
    if (window.location.protocol === 'file:') {
        alert("Security Error: This app cannot be run directly from the file system. Please use the Local Server URL: http://localhost:3000");
        return;
    }

    try {
        const response = await fetch('words.json');
        if (!response.ok) throw new Error("Failed to load words");
        words = await response.json();
        console.log("Loaded " + words.length + " words.");
    } catch (e) {
        console.error(e);
        alert("Error loading data. Make sure 'words.json' exists and you are running on http://localhost:3000");
        return;
    }

    // Check for active session
    const activeUser = localStorage.getItem('oxford_active_user');
    if (activeUser) {
        login(activeUser);
    } else {
        // Show login
        document.getElementById('login-overlay').style.opacity = 1;
    }
}

function handleLoginKey(event) {
    if (event.key === 'Enter') login();
}

function login(username = null) {
    if (!username) {
        username = document.getElementById('username-input').value.trim();
    }

    if (!username) {
        alert("Please enter a username");
        return;
    }

    currentUser = username.toLowerCase(); // Normalize
    localStorage.setItem('oxford_active_user', currentUser);

    loadStats();

    // UI Updates
    document.getElementById('login-overlay').style.opacity = 0;
    setTimeout(() => {
        document.getElementById('login-overlay').classList.add('hidden');
        document.getElementById('app').classList.remove('hidden');
    }, 500);

    document.getElementById('user-name-display').innerText = username;
    calculateLevelProgress();
    updateGamificationBar();
}

function logout() {
    localStorage.removeItem('oxford_active_user');
    location.reload();
}

function loadStats() {
    const key = `oxford_stats_${currentUser}`;
    const saved = localStorage.getItem(key);

    if (saved) {
        userStats = JSON.parse(saved);

        // Streak Logic
        const today = new Date().toDateString();
        if (userStats.lastLogin !== today) {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);

            if (userStats.lastLogin === yesterday.toDateString()) {
                userStats.streak++;
            } else if (userStats.lastLogin) {
                userStats.streak = 1;
            } else {
                userStats.streak = 1;
            }

            userStats.lastLogin = today;
            saveStats();
        }
    } else {
        // New User
        userStats = { ...defaultStats };
        userStats.lastLogin = new Date().toDateString();
        userStats.streak = 1;
        saveStats();
    }
}

function saveStats() {
    if (!currentUser) return;
    const key = `oxford_stats_${currentUser}`;
    localStorage.setItem(key, JSON.stringify(userStats));
}

function calculateLevelProgress() {
    const counts = { A1: 0, A2: 0, B1: 0, B2: 0 };
    const totals = { A1: 0, A2: 0, B1: 0, B2: 0 };

    words.forEach(w => {
        if (totals[w.level] !== undefined) totals[w.level]++;
        const p = userStats.progress[w.word];
        if (p && p.box > 0 && w.level) {
            counts[w.level]++;
        }
    });

    // Store percentages for locking logic
    const pcts = { A1: 0, A2: 0, B1: 0, B2: 0 };

    for (let level in totals) {
        if (totals[level] > 0) {
            const pct = Math.round((counts[level] / totals[level]) * 100);
            pcts[level] = pct;
            const el = document.getElementById(`progress-${level}`);
            if (el) el.innerText = `${pct}% Complete`;
        }
    }

    // Level Locking Logic (Threshold 70%)
    const a2 = document.getElementById('card-A2');
    const b1 = document.getElementById('card-B1');
    const b2 = document.getElementById('card-B2');

    if (a2 && b1 && b2) {
        if (pcts['A1'] < 70) a2.classList.add('locked');
        else a2.classList.remove('locked');

        if (pcts['A2'] < 70) b1.classList.add('locked');
        else b1.classList.remove('locked');

        if (pcts['B1'] < 70) b2.classList.add('locked');
        else b2.classList.remove('locked');
    }

    let mastered = 0;
    if (userStats.progress) {
        Object.values(userStats.progress).forEach(p => {
            if (p.box >= 4) mastered++;
        });
    }
    userStats.wordsMastered = mastered;
    document.getElementById('words-mastered').innerText = mastered;
}

// Leaderboard Logic
function updateLeaderboard() {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;

    list.innerHTML = '';
    const users = [];

    // Scan localStorage for 'oxford_stats_*'
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith('oxford_stats_')) {
            const username = key.replace('oxford_stats_', '');
            try {
                const data = JSON.parse(localStorage.getItem(key));
                users.push({ name: username, xp: data.xp || 0 });
            } catch (e) {
                console.error("Error parsing user data", e);
            }
        }
    }

    // Sort by XP desc
    users.sort((a, b) => b.xp - a.xp);

    // Limit to top 10
    users.slice(0, 10).forEach(u => {
        const li = document.createElement('li');
        li.className = 'leaderboard-item';
        // Highlight current user
        if (u.name === currentUser) {
            li.style.background = 'rgba(255,255,255,0.1)';
            li.style.borderRadius = '4px';
        }

        li.innerHTML = `
            <span class="leaderboard-name">${u.name}</span>
            <span class="leaderboard-xp">${u.xp} XP</span>
        `;
        list.appendChild(li);
    });
}

function updateGamificationBar() {
    document.getElementById('user-level').innerText = userStats.level;
    document.getElementById('user-xp').innerText = userStats.xp;
    document.getElementById('user-streak').innerText = userStats.streak;
    updateLeaderboard(); // Refresh leaderboard on change
}

// Learning Logic
function startLevel(level) {
    const card = document.getElementById(`card-${level}`);
    if (card && card.classList.contains('locked')) {
        alert("Bu seviye kilitli! Açmak için önceki seviyenin %70'ini tamamlamalısın.");
        return;
    }

    document.getElementById('dashboard').classList.add('hidden');
    document.getElementById('learning-area').classList.remove('hidden');

    // Filter words:
    const now = Date.now();

    console.log(`Starting Level: ${level} for User: ${currentUser}`);
    console.log("Total words: " + words.length);

    filteredWords = words.filter(w => {
        if (w.level !== level) return false;
        const p = userStats.progress[w.word];
        if (!p) return true; // New word
        return p.nextReview <= now;
    });

    console.log("Filtered 'Due' words: " + filteredWords.length);

    if (filteredWords.length === 0) {
        console.log("No due words. Fetching relevant words for level " + level);
        filteredWords = words.filter(w => w.level === level);

        filteredWords.sort((a, b) => {
            const pA = userStats.progress[a.word] || { box: 0 };
            const pB = userStats.progress[b.word] || { box: 0 };
            return pA.box - pB.box;
        });

        if (filteredWords.length === 0) {
            alert("Error: No words found for this level!");
            showDashboard();
            return;
        }
        filteredWords = filteredWords.slice(0, 20);
    } else {
        filteredWords.sort(() => Math.random() - 0.5);
        filteredWords = filteredWords.slice(0, 20);
    }

    currentWordIndex = 0;
    showCard();
}

function showDashboard() {
    document.getElementById('learning-area').classList.add('hidden');
    document.getElementById('dashboard').classList.remove('hidden');
    calculateLevelProgress(); // Update stats
}

async function showCard() {
    if (currentWordIndex >= filteredWords.length) {
        alert("Session Complete! +50 XP Bonus");
        addXP(50);
        showDashboard();
        return;
    }

    currentWord = filteredWords[currentWordIndex];
    const card = document.querySelector('.flashcard');
    card.classList.remove('flipped');

    // Update content
    document.getElementById('word-display').innerText = currentWord.word;
    document.getElementById('word-display-back').innerText = currentWord.word;
    document.getElementById('type-display').innerText = currentWord.type;

    // Reset definition and others
    const defArea = document.getElementById('definition-area');
    defArea.innerHTML = '<div class="loading-def">Loading definition...</div>';
    document.getElementById('phonetic-display').innerText = '';
    document.getElementById('turkish-display').innerText = 'Loading...';
    document.getElementById('example-display').innerText = '';

    // Fetch definition eagerly
    fetchDefinition(currentWord.word);
    fetchTurkishTranslation(currentWord.word);
}

async function fetchDefinition(word) {
    const cleanWord = word.split('(')[0].trim();

    try {
        const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${cleanWord}`);
        if (!response.ok) throw new Error("Definition not found");
        const data = await response.json();
        const entry = data[0];

        // Phonetic
        if (entry.phonetic) {
            document.getElementById('phonetic-display').innerText = entry.phonetic;
        } else if (entry.phonetics && entry.phonetics.length > 0) {
            const p = entry.phonetics.find(x => x.text);
            if (p) document.getElementById('phonetic-display').innerText = p.text;
        }

        // Meanings & Examples
        let html = '';
        let foundExample = null;

        const meanings = entry.meanings.slice(0, 2);

        meanings.forEach(m => {
            const def = m.definitions[0];
            if (def) {
                html += `
                    <div class="def-item">
                        <span class="def-pos">${m.partOfSpeech}</span>
                        ${def.definition}
                    </div>
                `;
                // Grab first example found
                if (!foundExample && def.example) {
                    foundExample = def.example;
                }
            }
        });

        document.getElementById('definition-area').innerHTML = html;

        if (foundExample) {
            document.getElementById('example-display').innerText = `"${foundExample}"`;
        } else {
            document.getElementById('example-display').innerText = "";
        }

    } catch (e) {
        document.getElementById('definition-area').innerHTML = '<div class="loading-def">Definition not available offline or word not found.</div>';
    }
}

async function fetchTurkishTranslation(word) {
    const cleanWord = word.split('(')[0].trim();
    try {
        const response = await fetch(`https://api.mymemory.translated.net/get?q=${cleanWord}&langpair=en|tr`);
        const data = await response.json();
        if (data.responseData) {
            let trCheck = data.responseData.translatedText;
            document.getElementById('turkish-display').innerText = trCheck;
        } else {
            document.getElementById('turkish-display').innerText = "Not found";
        }
    } catch (e) {
        console.error("Translation error", e);
        document.getElementById('turkish-display').innerText = "";
    }
}

function flipCard() {
    document.querySelector('.flashcard').classList.toggle('flipped');
}

function markResult(success) {
    const word = currentWord.word;
    if (!userStats.progress[word]) {
        userStats.progress[word] = { box: 0, nextReview: 0 };
    }

    const p = userStats.progress[word];

    if (success) {
        p.box++;
        addXP(10);
    } else {
        p.box = 0;
    }

    const intervals = [0, 1, 3, 7, 15, 30, 60];
    const days = intervals[Math.min(p.box, intervals.length - 1)];
    p.nextReview = Date.now() + (days * 24 * 60 * 60 * 1000);

    saveStats();
    updateGamificationBar();

    currentWordIndex++;
    showCard();
}

function addXP(amount) {
    userStats.xp += amount;
    const newLevel = 1 + Math.floor(userStats.xp / 1000);
    if (newLevel > userStats.level) {
        alert(`Level Up! You are now level ${newLevel}!`);
        userStats.level = newLevel;
    }
    updateGamificationBar();
    saveStats();
}

init();
