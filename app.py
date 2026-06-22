import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache variables to avoid hitting the GCP server on every load
FEED_CACHE = None
CACHE_TIME = 0
CACHE_DURATION = 300 # 5 minutes

def get_feed_data(force=False):
    global FEED_CACHE, CACHE_TIME
    current_time = time.time()
    
    # Use cache if valid and not forced
    if FEED_CACHE is not None and not force and (current_time - CACHE_TIME < CACHE_DURATION):
        return FEED_CACHE, True # Cached
    
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            updated = entry.find('atom:updated', ns)
            link = entry.find('atom:link', ns)
            content = entry.find('atom:content', ns)
            
            entry_title = title.text if title is not None else ""
            entry_updated = updated.text if updated is not None else ""
            entry_link = link.attrib.get('href', '') if link is not None else ""
            entry_content = content.text if content is not None else ""
            
            entries.append({
                'date': entry_title,
                'updated': entry_updated,
                'link': entry_link,
                'content': entry_content
            })
            
        FEED_CACHE = entries
        CACHE_TIME = current_time
        return entries, False # Freshly fetched
    except Exception as e:
        # Fallback to cache on network errors if cache exists
        if FEED_CACHE is not None:
            return FEED_CACHE, True
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/updates')
def api_updates():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        entries, cached = get_feed_data(force=force_refresh)
        return jsonify({
            'success': True,
            'cached': cached,
            'last_fetched': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(CACHE_TIME)),
            'entries': entries
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
