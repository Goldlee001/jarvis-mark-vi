const consoleBox = document.getElementById("console");
const commandInput = document.getElementById("commandInput");
const sendBtn = document.getElementById("sendBtn");
const micBtn = document.getElementById("micBtn");
const statusText = document.getElementById("status");
const reactor = document.getElementById("reactor");
const batteryEl = document.getElementById("batteryLevel");
const weatherEl = document.getElementById("weatherHud");
const clockEl = document.getElementById("liveClock");
const themeBtn = document.getElementById("themeBtn");
const keyBtn = document.getElementById("keyBtn");
const muteBtn = document.getElementById("muteBtn");
const wipeMemoryBtn = document.getElementById("wipeMemoryBtn");

// Load API key from secure local storage or fallback constant
let GEMINI_API_KEY = localStorage.getItem("jarvis_api_key") || "AQ.Ab8RN6KLWR73BZsJKKrFFIyedFoNS_E4GAmz3B9Z7Tm7F3oydw";
const GEMINI_MODEL = "gemini-3.8-flash";

// Register Service Worker for offline PWA support
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

// Configure API key directly from the HUD
keyBtn.addEventListener("click", () => {
  const entered = prompt("Enter your Gemini API Key (saved locally on this device):");
  if (entered && entered.trim()) {
    GEMINI_API_KEY = entered.trim();
    localStorage.setItem("jarvis_api_key", GEMINI_API_KEY);
    speak("Neural API key encrypted and stored in local vault, Sir.");
  }
});

let chatHistory = JSON.parse(localStorage.getItem("jarvis_memory") || "[]");
let voiceEnabled = true;
let currentBattery = "UNKNOWN";
let currentWeatherSummary = "Weather data syncing";


// 1. Live Clock Telemetry
function updateClock() {
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
setInterval(updateClock, 1000);
updateClock();

// 2. Real Android Battery Telemetry
if ("getBattery" in navigator) {
  navigator.getBattery().then((battery) => {
    const syncBattery = () => {
      const pct = Math.round(battery.level * 100);
      const state = battery.charging ? "⚡" : "";
      currentBattery = `${pct}% ${state}`.trim();
      batteryEl.textContent = currentBattery;
    };
    syncBattery();
    battery.addEventListener("levelchange", syncBattery);
    battery.addEventListener("chargingchange", syncBattery);
  });
} else {
  batteryEl.textContent = "N/A";
}

// 3. Live Environmental Telemetry (Enugu coordinates, free Open-Meteo API)
async function syncWeather() {
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=6.4402&longitude=7.4943&current=temperature_2m,relative_humidity_2m,wind_speed_10m"
    );
    const data = await res.json();
    const temp = Math.round(data.current.temperature_2m);
    const humidity = data.current.relative_humidity_2m;
    const wind = Math.round(data.current.wind_speed_10m);
    weatherEl.textContent = `${temp}°C`;
    currentWeatherSummary = `${temp}°C with ${humidity}% humidity and ${wind} km/h wind in Enugu`;
  } catch {
    weatherEl.textContent = "OFFLINE";
    currentWeatherSummary = "Environmental sensors offline";
  }
}
syncWeather();
setInterval(syncWeather, 600000); // Refresh every 10 mins

// 4. Theme, Voice & Memory Controls
themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("ghost-theme");
  const isGhost = document.body.classList.contains("ghost-theme");
  speak(isGhost ? "Ghost Stealth Blue activated." : "Classic cyan HUD restored.");
});

muteBtn.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  muteBtn.textContent = voiceEnabled ? "VOICE: ON" : "VOICE: OFF";
  if (!voiceEnabled && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    reactor.classList.remove("speaking");
  }
});

wipeMemoryBtn.addEventListener("click", () => {
  chatHistory = [];
  localStorage.removeItem("jarvis_memory");
  speak("Conversational memory core wiped clean, Sir.");
});

// 5. Text-to-Speech & Console Rendering
function speak(text) {
  addMessage(text, "jarvis-msg");
  if (!voiceEnabled || !("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(text);
  speech.rate = 1.03;
  speech.pitch = 0.92;

  speech.onstart = () => reactor.classList.add("speaking");
  speech.onend = () => reactor.classList.remove("speaking");

  window.speechSynthesis.speak(speech);
}

function addMessage(text, className) {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = (className === "user-msg" ? "> " : "J.A.R.V.I.S.: ") + text;
  consoleBox.appendChild(p);
  consoleBox.scrollTop = consoleBox.scrollHeight;
}

function addCodeBlock(codeText) {
  if (!codeText || !codeText.trim()) return;
  const card = document.createElement("div");
  card.className = "code-card";

  const pre = document.createElement("pre");
  pre.textContent = codeText;

  const copyBtn = document.createElement("button");
  copyBtn.className = "copy-btn";
  copyBtn.textContent = "COPY CODE";
  copyBtn.addEventListener("click", () => {
    navigator.clipboard?.writeText(codeText);
    copyBtn.textContent = "COPIED!";
    setTimeout(() => (copyBtn.textContent = "COPY CODE"), 1500);
  });

  card.appendChild(pre);
  card.appendChild(copyBtn);
  consoleBox.appendChild(card);
  consoleBox.scrollTop = consoleBox.scrollHeight;
}

// 6. Modular Actions Library
const Actions = {
  saveNote(text) {
    const notes = JSON.parse(localStorage.getItem("jarvis_notes") || "[]");
    notes.push({ text, savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
    localStorage.setItem("jarvis_notes", JSON.stringify(notes));
  },
  getNotes() {
    return JSON.parse(localStorage.getItem("jarvis_notes") || "[]");
  },
  clearNotes() {
    localStorage.removeItem("jarvis_notes");
  },
  webSearch(query) {
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank");
  },
  openUrl(url) {
    window.open(url, "_blank");
  }
};

// 7. Autonomous Gemini Agent with Persistent Memory + Code Output
async function askGeminiAgent(promptText) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY === "PASTE_YOUR_GEMINI_API_KEY_HERE") {
    speak("Neural core offline. Paste your Gemini API key into script.js to activate Mark V intelligence.");
    return;
  }

  statusText.textContent = "THINKING";
  reactor.classList.add("speaking");

  const notesContext = Actions.getNotes().map((n) => n.text).join("; ") || "None";

  chatHistory.push({ role: "user", parts: [{ text: promptText }] });
  if (chatHistory.length > 16) chatHistory = chatHistory.slice(-16);

  const systemPrompt = `You are J.A.R.V.I.S. Mark V, an autonomous personal AI assistant engineered by Gold Lee (Ghost Dev).
Live telemetry: Battery ${currentBattery}, Weather ${currentWeatherSummary}, Time ${new Date().toLocaleTimeString()}, Date ${new Date().toDateString()}.
Saved user notes: ${notesContext}.

Respond ONLY with valid JSON using this exact schema:
{
  "reply": "Concise, natural spoken response without raw code or markdown asterisks",
  "code": "Optional code snippet, command, or structured template if requested, otherwise empty string",
  "action": "NONE" | "SAVE_NOTE" | "CLEAR_NOTES" | "SEARCH" | "OPEN_URL" | "GHOST_THEME" | "CYAN_THEME",
  "payload": "The note text, search query, or full https URL if action requires one, otherwise empty string"
}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        generationConfig: { responseMimeType: "application/json" },
        contents: chatHistory
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "API request failed");

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText);

    const reply = parsed.reply || "Directive executed, Sir.";
    chatHistory.push({ role: "model", parts: [{ text: reply }] });
    localStorage.setItem("jarvis_memory", JSON.stringify(chatHistory));

    statusText.textContent = "ONLINE";
    reactor.classList.remove("speaking");

    if (parsed.action === "SAVE_NOTE" && parsed.payload) {
      Actions.saveNote(parsed.payload);
    } else if (parsed.action === "CLEAR_NOTES") {
      Actions.clearNotes();
    } else if (parsed.action === "SEARCH" && parsed.payload) {
      Actions.webSearch(parsed.payload);
    } else if (parsed.action === "OPEN_URL" && parsed.payload) {
      Actions.openUrl(parsed.payload);
    } else if (parsed.action === "GHOST_THEME") {
      document.body.classList.add("ghost-theme");
    } else if (parsed.action === "CYAN_THEME") {
      document.body.classList.remove("ghost-theme");
    }

    speak(reply);
    if (parsed.code) addCodeBlock(parsed.code);
  } catch (err) {
    statusText.textContent = "ERROR";
    reactor.classList.remove("speaking");
    speak(`Neural link error: ${err.message}`);
  }
}

// 8. Command Router
function processCommand(rawCmd) {
  const cleanCmd = rawCmd.trim();
  const cmd = cleanCmd.toLowerCase();
  if (!cmd) return;

  addMessage(cleanCmd, "user-msg");

  if (cmd === "system status" || cmd === "status") {
    const noteCount = Actions.getNotes().length;
    speak(`Mark V systems nominal. Battery at ${currentBattery}, current weather is ${currentWeatherSummary}, and ${noteCount} notes are stored in memory.`);
  } else if (cmd === "weather report" || cmd === "weather") {
    speak(`Current conditions: ${currentWeatherSummary}.`);
  } else if (cmd === "time") {
    speak(`The time is ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`);
  } else if (cmd === "read notes") {
    const notes = Actions.getNotes();
    if (notes.length === 0) speak("Your memory archive is empty.");
    else speak(`You have ${notes.length} notes: ${notes.map((n, i) => `${i + 1}. ${n.text}`).join(". ")}`);
  } else if (cmd.startsWith("calculate ")) {
    const expr = cmd.replace("calculate ", "").replace(/[^0-9+\-*/().%\s]/g, "");
    try {
      speak(`The answer is ${Function(`"use strict"; return (${expr})`)()}.`);
    } catch {
      speak("Invalid equation.");
    }
  } else {
    askGeminiAgent(cleanCmd);
  }
}

// 9. Controls & Quick Chips
sendBtn.addEventListener("click", () => {
  processCommand(commandInput.value);
  commandInput.value = "";
});

commandInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    processCommand(commandInput.value);
    commandInput.value = "";
  }
});

document.querySelectorAll(".chip[data-cmd]").forEach((chip) => {
  chip.addEventListener("click", () => {
    processCommand(chip.getAttribute("data-cmd"));
  });
});

// 10. Speech Recognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";

  micBtn.addEventListener("click", () => {
    statusText.textContent = "LISTENING";
    recognition.start();
  });

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    statusText.textContent = "ONLINE";
    processCommand(transcript);
  };

  recognition.onerror = () => {
    statusText.textContent = "USE CHROME";
  };
} else {
  micBtn.addEventListener("click", () => {
    speak("Voice input requires Chrome. Open your exported HTML file in Google Chrome for full microphone access.");
  });
}
.`);
  } else if (cmd === "read notes") {
    const notes = Actions.getNotes();
    if (notes.length === 0) speak("Your memory archive is empty.");
    else speak(`You have ${notes.length} notes: ${notes.map((n, i) => `${i + 1}. ${n.text}`).join(". ")}`);
  } else if (cmd.startsWith("calculate ")) {
    const expr = cmd.replace("calculate ", "").replace(/[^0-9+\-*/().%\s]/g, "");
    try {
      speak(`The answer is ${Function(`"use strict"; return (${expr})`)()}.`);
    } catch {
      speak("Invalid equation.");
    }
  } else {
    askGeminiAgent(cleanCmd);
  }
}

// 9. Controls & Quick Chips
sendBtn.addEventListener("click", () => {
  processCommand(commandInput.value);
  commandInput.value = "";
});

commandInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    processCommand(commandInput.value);
    commandInput.value = "";
  }
});

document.querySelectorAll(".chip[data-cmd]").forEach((chip) => {
  chip.addEventListener("click", () => {
    processCommand(chip.getAttribute("data-cmd"));
  });
});

// 10. Speech Recognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";

  micBtn.addEventListener("click", () => {
    statusText.textContent = "LISTENING";
    recognition.start();
  });

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    statusText.textContent = "ONLINE";
    processCommand(transcript);
  };

  recognition.onerror = () => {
    statusText.textContent = "USE CHROME";
  };
} else {
  micBtn.addEventListener("click", () => {
    speak("Voice input requires Chrome. Open your exported HTML file in Google Chrome for full microphone access.");
  });
        }
    
