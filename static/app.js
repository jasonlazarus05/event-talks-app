// Global State
let allUpdates = [];
let filteredUpdates = [];
let selectedUpdate = null;
let currentFilter = 'all';
let searchQuery = '';

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    statusText: document.getElementById('status-text'),
    statusDot: document.getElementById('status-dot'),
    searchInput: document.getElementById('search-input'),
    filtersContainer: document.getElementById('filters-container'),
    updatesList: document.getElementById('updates-list'),
    detailBlank: document.getElementById('detail-blank'),
    detailActive: document.getElementById('detail-active'),
    detailBadge: document.getElementById('detail-badge'),
    detailDate: document.getElementById('detail-date'),
    detailLink: document.getElementById('detail-link'),
    detailTitle: document.getElementById('detail-title-display'),
    detailHtmlContent: document.getElementById('detail-html-content'),
    tweetText: document.getElementById('tweet-text'),
    tweetResetBtn: document.getElementById('tweet-reset-btn'),
    charCount: document.getElementById('char-count'),
    copyBtn: document.getElementById('copy-btn'),
    tweetBtn: document.getElementById('tweet-btn'),
    toast: document.getElementById('toast-notification'),
    toastMessage: document.getElementById('toast-message'),
    detailBackBtn: document.getElementById('detail-back-btn')
};

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);

    // Refresh Handler
    elements.refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Search Input Handler
    elements.searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        applyFiltersAndSearch();
    });

    // Filter Chips Handler
    elements.filtersContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-chip')) {
            // Remove active from all
            document.querySelectorAll('.filter-chip').forEach(btn => btn.classList.remove('active'));
            // Add active to current
            e.target.classList.add('active');
            currentFilter = e.target.dataset.type;
            applyFiltersAndSearch();
        }
    });

    // Back Button Handler (Mobile)
    elements.detailBackBtn.addEventListener('click', () => {
        document.body.classList.remove('detail-open');
    });

    // Tweet Input Counter Handler
    elements.tweetText.addEventListener('input', () => {
        updateCharCounter();
    });

    // Tweet Reset Handler
    elements.tweetResetBtn.addEventListener('click', () => {
        if (selectedUpdate) {
            elements.tweetText.value = generateDefaultTweetText(selectedUpdate);
            updateCharCounter();
            showToast('Draft reset to original update!');
        }
    });

    // Clipboard Copy Handler
    elements.copyBtn.addEventListener('click', copyTweetToClipboard);

    // Share/Publish intent
    elements.tweetBtn.addEventListener('click', publishTweet);
});

// ==========================================================================
// Feed Retrieval & Parser
// ==========================================================================
async function fetchReleaseNotes(force = false) {
    setLoadingState(true);
    try {
        const url = force ? '/api/updates?refresh=true' : '/api/updates';
        const response = await fetch(url);
        const data = await response.json();

        if (data.success) {
            processFeedEntries(data.entries);
            
            // Update Status text
            elements.statusDot.className = 'status-dot green';
            const fetchType = data.cached ? '(Cached)' : '(Refreshed)';
            elements.statusText.textContent = `Synced: ${data.last_fetched} ${fetchType}`;
        } else {
            showToast(`Error: ${data.error || 'Failed to parse notes'}`);
            elements.statusDot.className = 'status-dot red';
            elements.statusText.textContent = 'Failed to fetch release notes';
        }
    } catch (error) {
        console.error(error);
        showToast('Network error while fetching updates');
        elements.statusDot.className = 'status-dot red';
        elements.statusText.textContent = 'Connection error';
    } finally {
        setLoadingState(false);
    }
}

function setLoadingState(isLoading) {
    if (isLoading) {
        elements.refreshBtn.classList.add('loading');
        elements.refreshBtn.disabled = true;
        elements.statusDot.className = 'status-dot loading';
        elements.statusText.textContent = 'Syncing latest release notes...';
        
        // Show loading state in list if list is empty
        if (allUpdates.length === 0) {
            elements.updatesList.innerHTML = `
                <div class="feed-loader">
                    <div class="spinner-dual"></div>
                    <p>Contacting Google Cloud release feed...</p>
                </div>
            `;
        }
    } else {
        elements.refreshBtn.classList.remove('loading');
        elements.refreshBtn.disabled = false;
    }
}

/**
 * Splits XML atom entries into individual update items based on their HTML content structure.
 */
function processFeedEntries(entries) {
    const updates = [];
    const parser = new DOMParser();

    entries.forEach((entry, entryIndex) => {
        // Parse the HTML content within this entry
        const doc = parser.parseFromString(entry.content, 'text/html');
        const children = Array.from(doc.body.children);
        
        let currentUpdate = null;
        let updateSubIndex = 0;

        children.forEach((child) => {
            const tagName = child.tagName.toLowerCase();
            
            if (tagName === 'h3') {
                // Save previous update if exists
                if (currentUpdate) {
                    updates.push(currentUpdate);
                }
                
                // Start a new sub-update item
                updateSubIndex++;
                currentUpdate = {
                    id: `update-${entryIndex}-${updateSubIndex}`,
                    type: child.textContent.trim(),
                    date: entry.date,
                    link: entry.link,
                    htmlContent: '',
                    textContent: ''
                };
            } else {
                // If there's content before any h3, default to "Update"
                if (!currentUpdate) {
                    updateSubIndex++;
                    currentUpdate = {
                        id: `update-${entryIndex}-${updateSubIndex}`,
                        type: 'Update',
                        date: entry.date,
                        link: entry.link,
                        htmlContent: '',
                        textContent: ''
                    };
                }
                currentUpdate.htmlContent += child.outerHTML;
                currentUpdate.textContent += child.textContent + ' ';
            }
        });

        // Push final update
        if (currentUpdate) {
            updates.push(currentUpdate);
        }
    });

    // Clean and assign variables
    allUpdates = updates.map(u => {
        u.textContent = u.textContent.replace(/\s+/g, ' ').trim();
        // Determine category lower case for filtering
        u.category = determineCategory(u.type);
        return u;
    });

    applyFiltersAndSearch();
}

function determineCategory(typeStr) {
    const t = typeStr.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('announcement')) return 'announcement';
    if (t.includes('change')) return 'change';
    if (t.includes('issue')) return 'issue';
    if (t.includes('breaking')) return 'breaking';
    return 'announcement'; // Fallback
}

// ==========================================================================
// Filters, Search & Render Pipeline
// ==========================================================================
function applyFiltersAndSearch() {
    filteredUpdates = allUpdates.filter(update => {
        // 1. Filter by category chip
        const matchesCategory = (currentFilter === 'all' || update.category === currentFilter);
        
        // 2. Filter by search query
        const matchesSearch = !searchQuery || 
            update.type.toLowerCase().includes(searchQuery) ||
            update.date.toLowerCase().includes(searchQuery) ||
            update.textContent.toLowerCase().includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });

    renderUpdatesTimeline();
}

function renderUpdatesTimeline() {
    elements.updatesList.innerHTML = '';

    if (filteredUpdates.length === 0) {
        elements.updatesList.innerHTML = `
            <div class="feed-empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <p>No release updates match your criteria.</p>
            </div>
        `;
        return;
    }

    filteredUpdates.forEach(update => {
        const card = document.createElement('div');
        card.id = update.id;
        card.className = `update-card ${selectedUpdate && selectedUpdate.id === update.id ? 'selected' : ''}`;
        
        // Dynamic CSS Category colors
        let colorVar = 'var(--color-default)';
        if (update.category === 'feature') colorVar = 'var(--color-feature)';
        if (update.category === 'announcement') colorVar = 'var(--color-announcement)';
        if (update.category === 'change') colorVar = 'var(--color-change)';
        if (update.category === 'issue') colorVar = 'var(--color-issue)';
        if (update.category === 'breaking') colorVar = 'var(--color-breaking)';
        
        card.style.setProperty('--category-color', colorVar);

        // Get truncated summary text for card
        let summaryText = update.textContent;
        if (summaryText.length > 150) {
            summaryText = summaryText.substring(0, 145) + '...';
        }

        card.innerHTML = `
            <div class="card-header">
                <span class="badge">${update.type}</span>
                <span class="card-date">${update.date}</span>
            </div>
            <div class="card-summary">${summaryText}</div>
        `;

        card.addEventListener('click', () => {
            selectUpdate(update);
        });

        elements.updatesList.appendChild(card);
    });
}

// ==========================================================================
// Details Panel & Share Center Action Logic
// ==========================================================================
function selectUpdate(update) {
    selectedUpdate = update;
    
    // Highlight active card
    document.querySelectorAll('.update-card').forEach(card => card.classList.remove('selected'));
    const activeCard = document.getElementById(update.id);
    if (activeCard) {
        activeCard.classList.add('selected');
    }

    // Populate active details panel
    elements.detailBadge.textContent = update.type;
    
    // Color code details badge
    let colorVar = 'var(--color-default)';
    if (update.category === 'feature') colorVar = 'var(--color-feature)';
    if (update.category === 'announcement') colorVar = 'var(--color-announcement)';
    if (update.category === 'change') colorVar = 'var(--color-change)';
    if (update.category === 'issue') colorVar = 'var(--color-issue)';
    if (update.category === 'breaking') colorVar = 'var(--color-breaking)';
    elements.detailBadge.style.backgroundColor = colorVar;
    elements.detailBadge.style.boxShadow = `0 2px 8px -2px ${colorVar}`;

    elements.detailDate.textContent = update.date;
    elements.detailLink.href = update.link;
    elements.detailTitle.textContent = `${update.type} Update - ${update.date}`;
    elements.detailHtmlContent.innerHTML = update.htmlContent;

    // Populate Tweet composer text
    elements.tweetText.value = generateDefaultTweetText(update);
    updateCharCounter();

    // Show Details UI & Hide Blank slate
    elements.detailBlank.classList.add('hidden');
    elements.detailActive.classList.remove('hidden');

    // On mobile, trigger layout panel toggle
    document.body.classList.add('detail-open');
}

/**
 * Creates an optimized tweet message text that fits under 280 characters
 */
function generateDefaultTweetText(update) {
    const tag = `📢 BigQuery ${update.type} (${update.date}): `;
    const footer = `\n\nDetails: ${update.link}\n#GoogleCloud #BigQuery`;
    
    // Determine char count budget: 280 limit
    // URLs are counted as exactly 23 characters by Twitter. Let's calculate budget:
    const fixedText = tag + footer;
    const fixedCharCount = getTwitterStyleLength(fixedText);
    const remainingBudget = 280 - fixedCharCount;

    let textBody = update.textContent;
    if (textBody.length > remainingBudget) {
        textBody = textBody.substring(0, remainingBudget - 4) + '...';
    }

    return `${tag}${textBody}${footer}`;
}

/**
 * Calculates character length based on Twitter standards (where all URLs are treated as 23 characters).
 */
function getTwitterStyleLength(str) {
    const urlPattern = /https?:\/\/[^\s]+/g;
    let urlCount = 0;
    
    // Strip URLs to measure rest of text
    const cleanStr = str.replace(urlPattern, () => {
        urlCount++;
        return '';
    });
    
    // Every URL counts as 23 characters
    return cleanStr.length + (urlCount * 23);
}

function updateCharCounter() {
    const text = elements.tweetText.value;
    const length = getTwitterStyleLength(text);
    
    elements.charCount.textContent = `${length} / 280`;

    // Apply color states depending on length
    elements.charCount.className = 'char-counter';
    if (length > 280) {
        elements.charCount.classList.add('danger');
        elements.tweetBtn.disabled = true;
    } else if (length > 250) {
        elements.charCount.classList.add('warning');
        elements.tweetBtn.disabled = false;
    } else {
        elements.tweetBtn.disabled = false;
    }
}

// ==========================================================================
// Clipboard & Share Integrations
// ==========================================================================
async function copyTweetToClipboard() {
    const text = elements.tweetText.value;
    try {
        await navigator.clipboard.writeText(text);
        showToast('Copied draft to clipboard!');
    } catch (err) {
        // Fallback for older browsers
        elements.tweetText.select();
        document.execCommand('copy');
        showToast('Copied draft to clipboard!');
    }
}

function publishTweet() {
    const text = elements.tweetText.value;
    const charCount = getTwitterStyleLength(text);
    
    if (charCount > 280) {
        showToast('Tweet is too long! Please trim it to under 280 characters.');
        return;
    }

    const shareUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'width=550,height=420,scrollbars=yes,resizable=yes');
}

// Helper to show modern status toasts
let toastTimeout;
function showToast(message) {
    clearTimeout(toastTimeout);
    elements.toastMessage.textContent = message;
    elements.toast.classList.remove('hidden');
    elements.toast.classList.remove('hiding');
    
    toastTimeout = setTimeout(() => {
        elements.toast.classList.add('hiding');
        setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, 200);
    }, 2500);
}
