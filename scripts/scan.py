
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
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = Path(__file__).resolve().parents[1]
SOURCES_FILE = ROOT / "sources.json"
FEED_FILE = ROOT / "data" / "feed.json"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; GrandLineFigures/3.0)"
}

IMAGE_OVERRIDES = {
    "https://one-piece.com/figure/83557/index.html":
        "https://en.megahobby.jp/cdn/shop/files/thumb_e9ca3a5f-f742-4f88-969f-25a3ab1169b2_300x300_crop_top.jpg?v=1791595900",

    "https://one-piece.com/figure/83806/index.html":
        "https://www.megahobby.jp/images/item/item_0000006226_wFPh4UjLRfav_01.jpg",

    "https://one-piece.com/figure/83675/index.html":
        "https://megahobby.jp/images/item/item_0000006182_Gm2t2ZsLvmse_01.jpg",

    # WALLSTAR Nami - Elbaf Arc, immagine dalla scheda ufficiale MegaHouse.
    "https://one-piece.com/figure/83505/index.html":
        "https://en.megahobby.jp/cdn/shop/files/wallstar-one-piece-nami-elbaf-arc_04_1024x.jpg?v=1791596063",

    # Immagini controllate manualmente.
    "https://one-piece.com/figure/82757/index.html":
        "https://animenoseichi.com/files/productos/imagen_2026-09-18_123146554_1.png",

    "https://www.clubhousestatues.com/product/one-piece-jacksdo-studio-king-broken-wings-ornament/":
        "https://www.kaioland.com/wp-content/uploads/2026/12/One-Piece-Jacksdo-Studio-King-Broken-Wings-Ornament-scaled.avif",

    "https://www.clubhousestatues.com/product/one-piece-as-studio-sanji-vinsmoke/":
        "https://www.kaioland.com/wp-content/uploads/2026/11/One-Piece-AS-Studio-Sanji-Vinsmoke-Resin-Statue-1.avif",

    # JacksDo - Onigashima Base Scene.
    "https://www.clubhousestatues.com/product/one-piece-jacksdo-studio-onigashima-base-scene/":
        "https://ssl.images-ssl-mars.com/73123/2022/02/12/8/3/8359ecffc0c7c8b3.jpg",
}

PRODUCT_TERMS = (
    "figure", "figurine", "statue", "resin",
    "garage kit", "scale figure", "banpresto",
    "megahouse", "portrait.of.pirates", "p.o.p",
    "ichiban kuji", "masterlise", "grandline",
    "grand line", "s.h.figuarts", "figuarts",
    "world collectable", "wcf", "nendoroid",
    "figuarts zero", "figure-rise", "prize figure",
    "collectible figure", "collectible statue",
    "jimei palace", "tsume", "prime 1",
    "one piece figure", "hyokufig", "look up",
    "るかっぷ",
)

EXCLUDE_TERMS = (
    "trading card", "card game", "tcg",
    "mcdonald", "happy meal", "spongebob",
    "sneaker", "apparel", "soundtrack",
    "episode", "chapter", "manga sales",
    "box office", "movie review", "mobile game",
    "video game", "theme park",
    "collaboration cafe", "café", "logo light",
)

BAD_IMAGE_TERMS = (
    "search-btn", "search_button", "search-icon",
    "search_icon", "favicon", "logo",
    "header", "footer", "banner",
    "loading", "placeholder", "no-image",
    "noimage", "blank", "spacer",
    "icon-", "/icons/", "sprite",
)


def clean(value):
    return " ".join(
        unescape(re.sub(r"<[^>]+>", " ", str(value or ""))).split()
    )


def valid_image_url(url, base_url=""):
    if not url:
        return ""

    url = unescape(str(url)).strip()

    if url.startswith("//"):
        url = "https:" + url
    elif base_url:
        url = urljoin(base_url, url)

    try:
        parsed = urlparse(url)

        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            return ""

        lowered = url.lower()

        # ONE PIECE.com resta una fonte per le schede e i dati,
        # ma le sue immagini vengono escluse: alcune URL hanno restituito
        # fotografie appartenenti a personaggi diversi.
        host = (parsed.hostname or "").lower()
        if host == "one-piece.com" or host.endswith(".one-piece.com"):
            return ""

        if any(term in lowered for term in BAD_IMAGE_TERMS):
            return ""

        if lowered.endswith((".svg", ".ico")):
            return ""

        return url
    except Exception:
        return ""


def first_srcset_url(value):
    if not value:
        return ""

    candidates = []

    for part in value.split(","):
        fields = part.strip().split()

        if fields:
            candidates.append(fields[0])

    return candidates[-1] if candidates else ""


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

    if any(x in text for x in (
        "reissue", "re-release", "re release",
        "再販", "再生産", "再発売", "ristampa", "ristamp"
    )):
        return "reprint"

    if any(x in text for x in (
        "pre-order", "preorder", "pre order",
        "reservations open", "予約開始", "予約受付",
        "preordine", "pre-ordine"
    )):
        return "preorder"

    if any(x in text for x in ("leak", "leaked", "リーク")):
        return "leak"

    if any(x in text for x in ("rumor", "rumour", "rumored", "噂")):
        return "rumor"

    if any(x in text for x in (
        "coming", "arrives", "launches",
        "release", "debut", "発売", "登場"
    )):
        return "release"

    return fallback


def classify_kind(title, default, link=""):
    text = (title + " " + link).lower()

    if any(x in text for x in (
        "resin", "garage kit", "jimei palace",
        "tsume", "prime 1", "statue", "resina", "garagekit"
    )):
        return "Resin"

    return default


def is_relevant(source_name, title, link):
    title = clean(title)
    lowered = title.lower()
    path = urlparse(link).path.lower().rstrip("/")
    name = source_name.lower()

    if "one piece.com" in name:
        return bool(re.search(r"/figure/\d+(?:/index\.html)?$", path))

    if "yasuee" in name:
        parts = [p for p in path.split("/") if p]

        if len(parts) != 2 or parts[0] != "news":
            return False

        relevant = any(
            term in lowered or term.replace(" ", "-") in path
            for term in PRODUCT_TERMS
        )

        excluded = any(term in lowered for term in EXCLUDE_TERMS)
        return relevant and not excluded

    if "kaioland" in name:
        is_one_piece = (
            "one piece" in lowered
            or "one-piece" in lowered
            or "one-piece" in path
        )

        excluded = any(term in lowered for term in EXCLUDE_TERMS)
        return is_one_piece and not excluded

    if "clubhouse statues" in name:
        return (
            "/product/" in path
            and len(title) >= 3
            and not any(term in lowered for term in EXCLUDE_TERMS)
        )

    relevant = any(term in lowered for term in PRODUCT_TERMS)
    excluded = any(term in lowered for term in EXCLUDE_TERMS)
    return relevant and not excluded


class LinkParser(HTMLParser):

    def __init__(self):
        super().__init__()
        self.links = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)

        if tag.lower() == "a":
            href = attrs.get("href")

            if href and self.current is None:
                self.current = {
                    "href": href,
                    "parts": [],
                    "image": ""
                }

        elif tag.lower() == "img" and self.current is not None:
            image = (
                attrs.get("data-large_image")
                or attrs.get("data-src")
                or attrs.get("data-original")
                or attrs.get("data-lazy-src")
                or attrs.get("src")
                or first_srcset_url(attrs.get("srcset", ""))
            )

            image = valid_image_url(image)

            if image and not self.current["image"]:
                self.current["image"] = image

    def handle_data(self, data):
        if self.current is not None:
            self.current["parts"].append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self.current is not None:
            title = clean(" ".join(self.current["parts"]))

            if title:
                self.links.append((
                    self.current["href"],
                    title,
                    self.current["image"]
                ))

            self.current = None


class ProductImageParser(HTMLParser):

    def __init__(self):
        super().__init__()
        self.candidates = []

    def add(self, url, score, label=""):
        if not url:
            return

        self.candidates.append({
            "url": url,
            "score": score,
            "label": label.lower()
        })

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)

        if tag.lower() == "meta":
            key = (
                attrs.get("property")
                or attrs.get("name")
                or attrs.get("itemprop")
                or ""
            ).lower()

            value = attrs.get("content", "")

            if key in ("og:image", "og:image:url"):
                self.add(value, 25, "og image")

            elif key in ("twitter:image", "twitter:image:src"):
                self.add(value, 20, "twitter image")

            elif key == "image":
                self.add(value, 25, "metadata image")

        if tag.lower() not in ("img", "source"):
            return

        image = (
            attrs.get("data-large_image")
            or attrs.get("data-src")
            or attrs.get("data-original")
            or attrs.get("data-lazy-src")
            or attrs.get("src")
            or first_srcset_url(attrs.get("srcset", ""))
        )

        if not image:
            return

        label = " ".join((
            attrs.get("class", ""),
            attrs.get("id", ""),
            attrs.get("alt", ""),
            attrs.get("itemprop", "")
        )).lower()

        score = 10

        if any(word in label for word in (
            "wp-post-image",
            "woocommerce-product-gallery",
            "product-image",
            "product-main",
            "product-gallery",
            "attachment-woocommerce_single",
            "mainvisual",
            "woocommerce-product-gallery__image",
            "product-main-image",
            "item_main",
            "item-image",
            "gallery"
        )):
            score += 60

        if any(word in label for word in (
            "thumbnail", "thumb", "small"
        )):
            score -= 5

        self.add(image, score, label)


def fetch_url(url):
    request = urllib.request.Request(url, headers=HEADERS)

    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read()


def fetch_product_image(url, expected_title=""):
    try:
        request = urllib.request.Request(url, headers=HEADERS)

        with urllib.request.urlopen(request, timeout=20) as response:
            html = response.read().decode("utf-8", errors="replace")

        parser = ProductImageParser()
        parser.feed(html)

        json_patterns = (
            r'"image"\s*:\s*"([^"]+)"',
            r'"image"\s*:\s*\[\s*"([^"]+)"',
            r'"image"\s*:\s*\{\s*"url"\s*:\s*"([^"]+)"'
        )

        for pattern in json_patterns:
            for match in re.finditer(pattern, html, re.IGNORECASE):
                parser.add(match.group(1), 55, "structured data")

        # Preferisci la galleria della scheda prodotto ai metadati social:
        # alcuni negozi riutilizzano una miniatura generica nei tag OpenGraph.
        title_words = {
            word.lower()
            for word in re.findall(r"[a-zA-Z0-9]+", expected_title)
            if len(word) >= 4 and word.lower() not in {
                "piece", "studio", "figure", "statue", "resin",
                "resina", "preorder", "pre-order", "limited"
            }
        }

        for candidate in parser.candidates:
            candidate_text = (
                candidate["url"] + " " + candidate.get("label", "")
            ).lower()
            matches = sum(1 for word in title_words if word in candidate_text)
            candidate["score"] += min(matches, 3) * 12

        candidates = sorted(
            parser.candidates,
            key=lambda item: item["score"],
            reverse=True
        )

        for candidate in candidates:
            image = valid_image_url(candidate["url"], url)

            if image:
                return image

    except Exception as error:
        print(
            f"Immagine non recuperata: "
            f"{url} ({type(error).__name__})"
        )

    return ""


def make_item(
    source,
    title,
    link,
    description="",
    date=None,
    image_url=""
):
    title = clean(title)[:220].strip()

    return {
        "id": hashlib.sha256(link.encode("utf-8")).hexdigest()[:20],
        "title": title,
        "description": clean(description)[:1000],
        "url": link,
        "image_url": valid_image_url(image_url, link),
        "published_at": parse_date(date),
        "source": source["name"],
        "type": classify(title, source.get("type", "release"), link),
        "kind": classify_kind(title, source.get("kind", "Ufficiale"), link),
        "region": source.get("region", "Internazionale"),
    }


def extract_image_from_html(html, base_url=""):
    if not html:
        return ""

    parser = ProductImageParser()
    parser.feed(html)

    candidates = sorted(
        parser.candidates,
        key=lambda item: item["score"],
        reverse=True
    )

    for candidate in candidates:
        image = valid_image_url(candidate["url"], base_url)

        if image:
            return image

    return ""


def read_feed(source):
    root = ET.fromstring(fetch_url(source["url"]))
    results = []

    for element in root.iter():
        if element.tag.split("}")[-1] not in ("item", "entry"):
            continue

        title = ""
        link = ""
        description = ""
        raw_description = ""
        date = ""
        image_url = ""

        for child in element:
            name = child.tag.split("}")[-1]

            if name == "title" and child.text:
                title = clean(child.text)

            elif name == "link":
                link = (
                    child.attrib.get("href")
                    or (child.text or "").strip()
                )

            elif name in (
                "description", "summary", "content", "encoded"
            ):
                raw_description += ET.tostring(
                    child,
                    encoding="unicode"
                )

                if child.text:
                    description = clean(child.text)

            elif name in (
                "pubDate", "published", "updated", "date"
            ) and child.text:
                date = child.text

            elif name in ("thumbnail", "content"):
                image_url = child.attrib.get("url") or image_url

            elif name == "enclosure":
                media_type = child.attrib.get("type", "")

                if media_type.startswith("image/"):
                    image_url = child.attrib.get("url", "")

        for child in element.iter():
            name = child.tag.split("}")[-1]

            if name in ("thumbnail", "content"):
                candidate = child.attrib.get("url", "")

                if candidate and not image_url:
                    image_url = candidate

        link = urljoin(source["url"], link)

        image_url = valid_image_url(image_url, link)

        if not image_url:
            image_url = extract_image_from_html(
                raw_description,
                link
            )

        if title and link and is_relevant(
            source["name"], title, link
        ):
            results.append(
                make_item(
                    source,
                    title,
                    link,
                    description,
                    date,
                    image_url
                )
            )

    return results


def read_html(source):
    raw = fetch_url(source["url"]).decode(
        "utf-8",
        errors="replace"
    )

    parser = LinkParser()
    parser.feed(raw)

    results = []
    base_host = urlparse(source["url"]).netloc

    for href, title, image_url in parser.links:
        link = urljoin(source["url"], href)
        parsed = urlparse(link)

        if parsed.scheme not in ("http", "https"):
            continue

        if parsed.netloc != base_host:
            continue

        if (
            source.get("path_contains")
            and source["path_contains"] not in parsed.path
        ):
            continue

        if len(title) < 3:
            continue

        if not is_relevant(source["name"], title, link):
            continue

        results.append(
            make_item(
                source,
                title,
                link,
                image_url=valid_image_url(image_url, source["url"])
            )
        )

    return list({
        item["url"]: item
        for item in results
    }.values())


def main():
    config = json.loads(
        SOURCES_FILE.read_text(encoding="utf-8")
    )

    items = {}

    if FEED_FILE.exists():
        try:
            old = json.loads(
                FEED_FILE.read_text(encoding="utf-8")
            )

            # Gli annunci già presenti non hanno una data storica
            # di individuazione: usiamo la data dell'ultimo feed
            # come riferimento iniziale, senza inventare date passate.
            legacy_discovered_at = (
                old.get("updated_at")
                or datetime.now(timezone.utc).isoformat()
            )

            for item in old.get("items", []):
                if not item.get("id"):
                    continue

                if not is_relevant(
                    item.get("source", ""),
                    item.get("title", ""),
                    item.get("url", "")
                ):
                    continue

                item["type"] = classify(
                    item.get("title", ""),
                    item.get("type", "release"),
                    item.get("url", "")
                )

                item["kind"] = classify_kind(
                    item.get("title", ""),
                    item.get("kind", "Ufficiale"),
                    item.get("url", "")
                )

                item["image_url"] = valid_image_url(
                    item.get("image_url", "")
                )

                # Data di riferimento per gli annunci già archiviati.
                if not item.get("discovered_at"):
                    item["discovered_at"] = legacy_discovered_at

                items[item["id"]] = item

        except (
            json.JSONDecodeError,
            OSError,
            TypeError
        ):
            pass

    for source in config.get("sources", []):
        try:
            if source.get("mode") == "html":
                found = read_html(source)
            else:
                found = read_feed(source)

            for item in found:
                previous = items.get(item["id"], {})

                # Conserva la prima data di individuazione.
                # Per un annuncio nuovo registra la data attuale.
                if previous.get("discovered_at"):
                    item["discovered_at"] = previous["discovered_at"]
                else:
                    item["discovered_at"] = datetime.now(
                        timezone.utc
                    ).isoformat()

                if not item.get("image_url"):
                    item["image_url"] = valid_image_url(
                        previous.get("image_url", "")
                    )

                items[item["id"]] = item

            print(
                f"OK: {source['name']} - "
                f"{len(found)} prodotti pertinenti, "
                f"{sum(bool(x.get('image_url')) for x in found)} con immagine"
            )

        except Exception as error:
            print(
                f"ERRORE: {source.get('name', 'Fonte')}: "
                f"{type(error).__name__}: {error}"
            )

    # Ricontrolla le pagine prodotto dei rivenditori di statue.
    # ONE PIECE.com non viene più interrogato per recuperare fotografie.
    targets = [
        item for item in items.values()
        if (
            item.get("url", "").startswith("http")
            and (
                "kaioland" in item.get("source", "").lower()
                or "clubhouse statues" in item.get("source", "").lower()
            )
        )
    ]

    print(
        f"Ricerca immagini nelle schede prodotto: "
        f"{len(targets)} pagine"
    )

    recovered = 0

    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = {
            executor.submit(
                fetch_product_image,
                item["url"],
                item.get("title", "")
            ): item
            for item in targets
        }

        for future in as_completed(futures):
            item = futures[future]

            try:
                image = future.result()

                if image:
                    item["image_url"] = image
                    recovered += 1

            except Exception:
                pass

    print(f"Nuove immagini recuperate: {recovered}")

    # Le immagini controllate manualmente hanno sempre la precedenza.
    for item in items.values():
        override = IMAGE_OVERRIDES.get(item.get("url", ""))

        if override:
            item["image_url"] = override

    # Prima la data di aggiunta all'archivio.
    # La data di pubblicazione viene usata solo come ripiego.
    ordered = sorted(
        items.values(),
        key=lambda item: (
            item.get("discovered_at")
            or item.get("published_at")
            or ""
        ),
        reverse=True
    )

    output = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "items": ordered[:1000]
    }

    FEED_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    FEED_FILE.write_text(
        json.dumps(output, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    image_count = sum(
        bool(valid_image_url(item.get("image_url", "")))
        for item in output["items"]
    )

    missing_count = len(output["items"]) - image_count

    print(f"Archivio aggiornato: {len(output['items'])} prodotti")
    print(f"Prodotti con anteprima valida: {image_count}")
    print(f"Prodotti senza anteprima: {missing_count}")


if __name__ == "__main__":
    main()
