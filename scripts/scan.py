import json
import hashlib
import re
import urllib.request
import xml.etree.ElementTree as ET
from html import unescape
from html.parser import HTMLParser
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
SOURCES_FILE = ROOT / "sources.json"
FEED_FILE = ROOT / "data" / "feed.json"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; GrandLineFigures/1.2)"}

PRODUCT_TERMS = (
    "figure", "figurine", "statue", "resin", "garage kit", "scale figure",
    "banpresto", "megahouse", "portrait.of.pirates", "p.o.p", "ichiban kuji",
    "masterlise", "grandline", "grand line", "s.h.figuarts", "figuarts",
    "world collectable", "wcf", "nendoroid", "figuarts zero", "figure-rise",
    "prize figure", "collectible figure", "collectible statue", "jimei palace",
    "tsume", "prime 1", "one piece figure", "hyokufig", "look up", "るかっぷ",
)
EXCLUDE_TERMS = (
    "trading card", "card game", "tcg", "mcdonald", "happy meal",
    "spongebob", "sneaker", "apparel", "soundtrack", "episode",
    "chapter", "manga sales", "box office", "movie review", "mobile game",
    "video game", "theme park", "collaboration cafe", "café", "logo light",
)


def clean(value):
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", str(value or ""))).split())


def parse_date(value):
    if not value:
        return None
    value = clean(value)
    try:
        dt = parsedate_to_datetime(value)
    except Exception:
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except Exception:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat()


def classify(title, fallback, link=""):
    text = (title + " " + link).lower()
    if any(x in text for x in ("reissue", "re-release", "re release", "再販", "再生産", "再発売", "ristampa", "ristamp")):
        return "reprint"
    if any(x in text for x in ("pre-order", "preorder", "pre order", "reservations open", "予約開始", "予約受付", "preordine", "pre-ordine")):
        return "preorder"
    if any(x in text for x in ("leak", "leaked", "リーク")):
        return "leak"
    if any(x in text for x in ("rumor", "rumour", "rumored", "噂")):
        return "rumor"
    if any(x in text for x in ("coming", "arrives", "launches", "release", "debut", "発売", "登場")):
        return "release"
    return fallback


def classify_kind(title, default, link=""):
    text = (title + " " + link).lower()
    if any(x in text for x in ("resin", "garage kit", "jimei palace", "tsume", "prime 1", "statue", "resina", "garagekit")):
        return "Resin"
    return default


def is_relevant(source_name, title, link):
    title = clean(title)
    path = urlparse(link).path.lower().rstrip("/")
    name = source_name.lower()
    if "one piece.com" in name:
        # Solo schede prodotto numerate, non menu e categorie.
        return bool(re.search(r"/figure/\d+(?:/index\.html)?$", path))
    if "yasuee" in name:
        # Yasuee usa /news/ip/<categoria> per gli archivi: non sono articoli.
        # Gli articoli hanno invece un solo slug dopo /news/.
        parts = [p for p in path.split("/") if p]
        if len(parts) != 2 or parts[0] != "news":
            return False
        if not any(term in title.lower() or term.replace(" ", "-") in path for term in PRODUCT_TERMS):
            return False
        if any(term in title.lower() or term.replace(" ", "-") in path for term in EXCLUDE_TERMS):
            return False
        return True
    lowered = title.lower()
    return any(term in lowered for term in PRODUCT_TERMS) and not any(term in lowered for term in EXCLUDE_TERMS)


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            href = dict(attrs).get("href")
            if href:
                self.current = {"href": href, "parts": []}

    def handle_data(self, data):
        if self.current is not None:
            self.current["parts"].append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self.current is not None:
            title = clean(" ".join(self.current["parts"]))
            if title:
                self.links.append((self.current["href"], title))
            self.current = None


def fetch_url(url):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read()


def make_item(source, title, link, description="", date=None):
    title = clean(title)
    # Evita che il testo descrittivo accodato al titolo diventi un titolo enorme.
    title = re.split(r"\s+(?=(?:BANPRESTO|MegaHouse|Bandai|The figure|This figure|It features|The statue)\s+(?:has|is|will|features|stands|measures|uses))", title, maxsplit=1, flags=re.I)[0]
    title = title[:220].strip()
    return {
        "id": hashlib.sha256(link.encode("utf-8")).hexdigest()[:20],
        "title": title,
        "description": clean(description)[:1000],
        "url": link,
        "published_at": parse_date(date),
        "source": source["name"],
        "type": classify(title, source.get("type", "release"), link),
        "kind": classify_kind(title, source.get("kind", "Ufficiale"), link),
        "region": source.get("region", "Internazionale"),
    }


def read_feed(source):
    root = ET.fromstring(fetch_url(source["url"]))
    results = []
    for element in root.iter():
        if element.tag.split("}")[-1] not in ("item", "entry"):
            continue
        title = link = description = date = ""
        for child in element:
            name = child.tag.split("}")[-1]
            if name == "title" and child.text:
                title = clean(child.text)
            elif name == "link":
                link = child.attrib.get("href") or (child.text or "").strip()
            elif name in ("description", "summary", "content", "encoded") and child.text:
                description = clean(child.text)
            elif name in ("pubDate", "published", "updated", "date") and child.text:
                date = child.text
        if title and link:
            link = urljoin(source["url"], link)
            if is_relevant(source["name"], title, link):
                results.append(make_item(source, title, link, description, date))
    return results


def read_html(source):
    raw = fetch_url(source["url"]).decode("utf-8", errors="replace")
    parser = LinkParser()
    parser.feed(raw)
    results = []
    base_host = urlparse(source["url"]).netloc
    for href, title in parser.links:
        link = urljoin(source["url"], href)
        parsed = urlparse(link)
        if parsed.scheme not in ("http", "https") or parsed.netloc != base_host:
            continue
        if source.get("path_contains") and source["path_contains"] not in parsed.path:
            continue
        if len(title) < 12 or not is_relevant(source["name"], title, link):
            continue
        results.append(make_item(source, title, link))
    return list({item["url"]: item for item in results}.values())


def main():
    config = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))
    items = {}
    if FEED_FILE.exists():
        try:
            old = json.loads(FEED_FILE.read_text(encoding="utf-8"))
            for item in old.get("items", []):
                if item.get("id") and is_relevant(item.get("source", ""), item.get("title", ""), item.get("url", "")):
                    # Ricalcola classificazione anche per gli elementi già archiviati.
                    item["type"] = classify(item.get("title", ""), item.get("type", "release"), item.get("url", ""))
                    item["kind"] = classify_kind(item.get("title", ""), item.get("kind", "Ufficiale"), item.get("url", ""))
                    items[item["id"]] = item
        except (json.JSONDecodeError, OSError, TypeError):
            pass
    for source in config.get("sources", []):
        try:
            found = read_html(source) if source.get("mode") == "html" else read_feed(source)
            for item in found:
                items[item["id"]] = item
            print(f"OK: {source['name']} - {len(found)} prodotti pertinenti")
        except Exception as error:
            print(f"ERRORE: {source.get('name', 'Fonte')}: {type(error).__name__}: {error}")
    ordered = sorted(items.values(), key=lambda item: item.get("published_at") or "", reverse=True)
    output = {"updated_at": datetime.now(timezone.utc).isoformat(), "items": ordered[:1000]}
    FEED_FILE.parent.mkdir(parents=True, exist_ok=True)
    FEED_FILE.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Archivio aggiornato: {len(output['items'])} prodotti pertinenti")


if __name__ == "__main__":
    main()
