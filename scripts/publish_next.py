#!/usr/bin/env python3
"""Publish the next scheduled article.

Scheduled drafts live in scheduled/<YYYY-MM-DD>-<slug>.html.txt.
This script moves the earliest draft to <slug>.html at the repo root,
lists it on guides.html, and adds it to sitemap.xml and urls.txt.
Run by .github/workflows/publish-article.yml every day, or by hand:
    python3 scripts/publish_next.py
"""
import os, re, shutil, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def main():
    drafts = sorted(glob.glob(os.path.join(ROOT, "scheduled", "*.html.txt")))
    if not drafts:
        print("NONE: no scheduled articles left.")
        return 0
    path = drafts[0]
    fname = os.path.basename(path)                 # 2027-01-01-cadr-per-watt.html.txt
    stem = fname[:-len(".html.txt")]               # 2027-01-01-cadr-per-watt
    date, slug = stem[:10], stem[11:]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) or not slug:
        print(f"SKIP: bad draft name {fname}")
        return 1
    dest = os.path.join(ROOT, slug + ".html")
    if os.path.exists(dest):
        print(f"SKIP: {slug}.html already exists")
        return 1
    html = open(path).read()
    m = re.search(r"<title>(.*?)</title>", html, re.S)
    title = m.group(1).replace(" — AQI Tracker", "").strip() if m else slug
    m = re.search(r'<meta name="description" content="(.*?)">', html, re.S)
    desc = m.group(1).strip() if m else ""
    shutil.move(path, dest)

    # guides.html index
    gp = os.path.join(ROOT, "guides.html")
    g = open(gp).read()
    if f'href="{slug}.html"' not in g:
        entry = (f'<div class="panel"><h3><a href="{slug}.html">{title}</a></h3>'
                 f'<p class="small muted" style="margin-top:10px">{desc}</p>'
                 f'<p class="micro muted" style="margin-top:10px"><time datetime="{date}">{date}</time></p></div>\n')
        assert "<!-- ARTICLES:END -->" in g, "guides markers missing"
        g = g.replace("<!-- ARTICLES:END -->", entry + "<!-- ARTICLES:END -->", 1)
        open(gp, "w").write(g)

    # sitemap.xml
    sp = os.path.join(ROOT, "sitemap.xml")
    s = open(sp).read()
    url = f"https://aqitracker.com/{slug}.html"
    if url not in s:
        s = s.replace("</urlset>", f'<url><loc>{url}</loc><lastmod>{date}</lastmod></url>\n</urlset>', 1)
        open(sp, "w").write(s)

    # urls.txt
    up = os.path.join(ROOT, "urls.txt")
    u = open(up).read()
    if url not in u:
        open(up, "w").write(u.rstrip() + f"\n{url}\n")

    print(f"PUBLISHED:{slug}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
