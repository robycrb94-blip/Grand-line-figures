import json
import hashlib
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES_FILE = ROOT / "sources.json"
FEED_FILE = ROOT / "data" / "feed.json"


def clean(value):
    if not value:
        return ""
    return " ".join(unescape(str(value)).split())


def parse_date(value):
    if not value:
        return None
    try:
        dt = parsedate_to_datetime(value)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        try:
            return datetime.fromisoformat(
                value.replace("Z", "+00:00")
            ).astimezone(timezone.utc).isoformat()
        except Exception:
            return None


def get_text(element, names):
    for child in element:
        if child.tag.split("}")[-1] in names and child.text:
            return clean(child.text)
    return ""


def get_link(element):
    for child in element:
        if child.tag.split("}")[-1] == "link":
            href = child.attrib.get("href")
            if href:
                return href
            if child.text:
                return child.text.strip()
    return ""


def read_feed(source):
    request = urllib.request.Request(
        source["url"],
        headers={"User-Agent": "GrandLineFigures/1.0"},
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        content = response.read()

    root = ET.fromstring(content)
    results = []

    for element in root.iter():
        if element.tag.split("}")[-1] not in ("item", "entry"):
            continue

        title = get_text(element, ["title"])
        link = get_link(element)
        description = get_text(
            element, ["description", "summary", "content", "encoded"]
        )
        date = get_text(element, ["pubDate", "published", "updated", "date"])

        if not title or not link:
            continue

        item_id = hashlib.sha256(link.encode("utf-8")).hexdigest()[:20]
        results.append({
            "id": item_id,
            "title": title,
            "description": description[:1000],
            "url": link,
            "published_at": parse_date(date),
            "source": source["name"],
            "type": source["type"],
            "kind": source["kind"],
            "region": source["region"],
        })

    return results


def main():
    with open(SOURCES_FILE, encoding="utf-8") as file:
        config = json.load(file)

    items = {}
    if FEED_FILE.exists():
        try:
            old = json.loads(FEED_FILE.read_text(encoding="utf-8"))
            for item in old.get("items", []):
                items[item["id"]] = item
        except (json.JSONDecodeError, OSError, KeyError, TypeError):
            pass

    for source in config.get("sources", []):
        try:
            found = read_feed(source)
            for item in found:
                items[item["id"]] = item
            print(f"OK: {source['name']} - {len(found)} elementi")
        except Exception as error:
            print(f"ERRORE: {source.get('name', 'Fonte')}: {error}")

    ordered = sorted(
        items.values(),
        key=lambda item: item.get("published_at") or "",
        reverse=True,
    )
    output = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "items": ordered[:1000],
    }

    FEED_FILE.parent.mkdir(parents=True, exist_ok=True)
    FEED_FILE.write_text(
        json.dumps(output, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Archivio aggiornato: {len(output['items'])} segnalazioni")


if __name__ == "__main__":
    main()
