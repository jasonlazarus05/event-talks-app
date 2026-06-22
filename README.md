# BigQuery Release Pulse

An interactive, responsive dashboard built with Python Flask and plain vanilla HTML5, CSS3, and JavaScript that aggregates the official Google Cloud BigQuery release notes and enables you to select and publish optimized Tweets about updates in one click.

---

## 🌟 Features

- **Live Aggregation & Parser**: Fetches the official Google Cloud BigQuery RSS/Atom feed and divides complex daily multi-updates into distinct category items.
- **Category Badge Filter & Search**: Instantly filters updates by severity type (Features, Announcements, Changes, Issues, Breaking) or searches by keywords (e.g. Gemini, UDFs).
- **Intelligent Tweet Composer**:
  - Automatically drafts a formatted tweet preview based on the active release note.
  - Implements a custom character counter using X's standard URL rules (where URLs count as exactly 23 characters).
  - Truncates descriptions gracefully to fit within the 280-character budget.
- **On-Demand Cache Sync**: Uses in-memory server caching (5-minute TTL) to guarantee lightning-fast load times while supporting a force-refresh trigger complete with animation spinners.
- **Responsive Fluid Layout**: Adaptable dual-pane dashboard for desktops that transforms into a single-column app layout on mobile screens with interactive drawers and back-navigation.

---

## 🛠️ Tech Stack

- **Backend**: Python, Flask, `urllib` (Standard Library HTTP client), `xml.etree.ElementTree` (Standard XML parsing)
- **Frontend**: Plain Vanilla HTML5, CSS3 Custom Properties (variables), JavaScript (ES6+, DOMParser, Fetch API)
- **Icons**: Lightweight, scalable inline SVGs (no external network dependencies)
- **Typography**: Google Fonts (Outfit & Inter)

---

## 📂 Project Structure

```text
event-talks-app/
│
├── static/
│   ├── app.js       # Client logic: feed parsing, filters, and X/Twitter drafting
│   └── style.css    # Responsive obsidian dark mode theme with glassmorphic cards
│
├── templates/
│   └── index.html   # Main dashboard structure (SEO-optimized, inline SVGs)
│
├── .gitignore       # Exclusions for Python caches, virtualenvs, and IDE settings
├── app.py           # Flask server entrypoint, cache manager, and Atom feed proxy
└── README.md        # Project guide and instructions
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.8 or higher installed on your system.
- Git (optional, for version control).

### 1. Clone & Navigate to the Project
```bash
git clone https://github.com/your-username/event-talks-app.git
cd event-talks-app
```

### 2. Install Flask (if not already installed)
```bash
pip install Flask
```

### 3. Run the Development Server
```bash
python app.py
```

After launching, the application will be running locally at:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🐦 Tweeting & URL Counting Guidelines

X / Twitter counts all hyperlinks as exactly **23 characters**, regardless of their actual length (which is often much longer due to query anchors/parameters).

This application implements Twitter's standard regex calculation inside `static/app.js`:
- The plain text body length is calculated.
- All links matched inside the composer textarea are stripped and added as 23 characters.
- The default template automatically shrinks the update summary text dynamically to fit the remaining budget so that URLs and default hashtags (`#GoogleCloud #BigQuery`) are never cut off.
