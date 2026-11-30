# 🐍 NEON SNAKE

A fully-featured, modern arcade Snake game built with pure **HTML5**, **CSS3**, and **Vanilla JavaScript** – no frameworks, no dependencies.

---

## 🎮 Features

| Feature | Details |
|---|---|
| Classic snake gameplay | Move, grow, avoid walls & self |
| Three difficulty modes | Easy · Medium · Hard |
| Increasing speed | Speeds up every 50 points |
| Real-time score | Score, Best, Level – live display |
| High-score persistence | Saved in `localStorage` |
| Sound effects | Web Audio API – eat & game-over sounds |
| Mute / Unmute | Toggle anytime, preference saved |
| Countdown timer | 3-2-1-GO! before each game |
| Pause / Resume | Button + Spacebar |
| Mobile D-pad | On-screen arrow controls |
| Swipe gestures | Swipe on canvas to steer |
| Keyboard | Arrow keys + WASD + Space |
| Responsive design | Works on desktop, tablet, and mobile |
| Neon aesthetic | Dark theme, glowing snake & food |

---

## 🗂️ Project Structure

```
neon-snake/
├── index.html          ← Game markup & overlay screens
├── css/
│   └── style.css       ← All styling & responsive layout
├── js/
│   └── script.js       ← Full game logic (canvas, audio, state)
└── README.md           ← This file
```

---

## 🚀 Setup & Usage

### Local (no server needed)
1. Open **File Explorer** and navigate to the `neon-snake/` folder.
2. Double-click **`index.html`** to open it in your default browser.
3. That's it – the game runs fully offline.

### Via Live Server (VS Code)
1. Install the **Live Server** extension in VS Code.
2. Right-click `index.html` → **Open with Live Server**.

---

## 🕹️ Controls

### Desktop
| Action | Keys |
|---|---|
| Move Up | `↑` or `W` |
| Move Down | `↓` or `S` |
| Move Left | `←` or `A` |
| Move Right | `→` or `D` |
| Pause / Resume | `Space` |

### Mobile
- Tap the **on-screen D-pad** (▲ ▼ ◀ ▶)
- Or **swipe** on the game board

---

## ⚙️ Difficulty Modes

| Mode | Initial Speed | Min Speed | Speed Step |
|---|---|---|---|
| Easy   | 130 ms/tick | 80 ms | 5 ms |
| Medium | 100 ms/tick | 55 ms | 7 ms |
| Hard   | 70 ms/tick  | 35 ms | 10 ms |

Speed increases every 50 points earned.

---

## 📱 Browser Compatibility

Tested and supported on:
- ✅ Chrome / Chromium (desktop & Android)
- ✅ Firefox
- ✅ Edge
- ✅ Safari (desktop & iOS)
- ✅ Samsung Internet

Requires a browser that supports:
- HTML5 Canvas API
- Web Audio API
- CSS Grid & Custom Properties
- `localStorage`

---

## 🛠️ Technical Notes

- **No build tools** – open `index.html` directly.
- **Audio**: The Web Audio API is used to synthesize beeps (no audio files needed). It is unlocked on the first user tap/click.
- **Responsive canvas**: The canvas auto-resizes to fill its container while maintaining a square aspect ratio.
- **Particle background**: CSS-animated particles in the background (no canvas cost).
- **Direction buffer**: Input is buffered so fast key-presses don't cause 180° reversals.

---

## 📸 Score System

- Each food piece = **+10 points**
- Level = `floor(score / 50) + 1`
- Best score persisted in `localStorage` under key `neonSnakeBest`

---

## ⚠️ Known Limitations

- Sound requires a browser that supports the Web Audio API (all modern browsers do).
- On iOS Safari, audio may need a user interaction before playing; the first tap on **START GAME** unlocks it automatically.
- The game is not designed to work inside sandboxed iframes without `allow-scripts`.

---

*Built with ❤️ and pure web technologies — no frameworks harmed.*
