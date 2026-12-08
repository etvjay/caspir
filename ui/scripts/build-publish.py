#!/usr/bin/env python3
"""Build the GitHub Pages publish tree for Caspir.

Assembles a flat publish tree from the ui/ sources WITHOUT restructuring
the source layout:

  publish/index.html        <- ui/landing/index.html (refs remapped)
  publish/landing.css|js    <- ui/landing/
  publish/assets/           <- ui/landing/assets/ (hero photo, no sidecars)
  publish/shared/           <- ui/shared/ (verbatim)
  publish/vendor/           <- ui/vendor/ (verbatim)
  publish/app/              <- ui/app/dist/ (verbatim, except the
                               "../landing/" href -> "../")
  publish/docs/             <- ui/docs/content/ (refs remapped) +
                               ui/docs/{docs.css,docs.js,
                               search-index.json,llms.txt}

Remapping rule: every relative href/src/data-root/data-search-index in a
copied file is resolved against its SOURCE location to a repo path, mapped
through REPO_TO_PUBLISH below, and recomputed relative to its PUBLISH
location. In-docs relative links map to themselves, so they are untouched.
Absolute URLs, anchors and mailto: links are left alone.

The script FAILS (exit 1) if any remapped reference does not resolve to a
file inside the publish tree, so a broken route can never be published.

Usage:  python3 ui/scripts/build-publish.py [OUT_DIR]
Default OUT_DIR is /tmp/caspir-publish. The source tree is never modified.
"""
import os
import re
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]  # ~/workspace/scoped-celo
UI = REPO / "ui"
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/caspir-publish")

# repo directory -> publish directory (for directory references like "../app/").
REPO_DIR_TO_PUBLISH = {
    "ui/landing": "",
    "ui/app": "app",
    "ui/docs": "docs",
    "ui/docs/content": "docs",
    "ui/shared": "shared",
    "ui/vendor": "vendor",
    "ui/app/dist": "app",
}
REPO_TO_PUBLISH = {
    "ui/landing/index.html": "index.html",
    "ui/landing/landing.css": "landing.css",
    "ui/landing/landing.js": "landing.js",
    "ui/app/index.html": "app/index.html",
}


def publish_target(repo_rel: str) -> str | None:
    """Map a repo-relative path to its publish-relative path, or None."""
    if repo_rel in REPO_TO_PUBLISH:
        return REPO_TO_PUBLISH[repo_rel]
    for prefix, pub_prefix in (
        ("ui/landing/assets/", "assets/"),
        ("ui/shared/", "shared/"),
        ("ui/vendor/", "vendor/"),
        ("ui/app/dist/", "app/"),
        ("ui/docs/content/", "docs/"),
    ):
        if repo_rel.startswith(prefix):
            return pub_prefix + repo_rel[len(prefix):]
    for f in ("ui/docs/docs.css", "ui/docs/docs.js",
              "ui/docs/search-index.json", "ui/docs/llms.txt"):
        if repo_rel == f:
            return "docs/" + f.split("/")[-1]
    return None


ATTR_RE = re.compile(
    r"""(?P<attr>(?:href|src|data-root|data-search-index)\s*=\s*["'])(?P<url>[^"']*)(?P<q>["'])"""
)
JS_IMPORT_RE = re.compile(
    r"""(?P<prefix>(?:import\s*\(\s*|from\s*)["'])(?P<url>\.\./[^"']*)(?P<q>["'])"""
)


def remap_ref(url: str, src_file: Path, out_file: Path) -> str:
    """Remap one relative reference from source layout to publish layout."""
    if not url or url.startswith(("#", "http://", "https://", "mailto:",
                                  "data:", "tel:")):
        return url
    frag = ""
    if "#" in url:
        url, frag = url.split("#", 1)
        frag = "#" + frag
    if not url:
        return url + frag  # pure anchor
    trailing_slash = url.endswith("/")
    # Resolve against the SOURCE file's directory, in repo-relative terms.
    src_dir = src_file.parent.relative_to(REPO)
    target = os.path.normpath(str(src_dir / url))
    pub_target = publish_target(target)
    is_dir = False
    if pub_target is None:
        # Directory reference (e.g. "../app/"): map the dir, else its index.
        if target.rstrip("/") in REPO_DIR_TO_PUBLISH:
            pub_target = REPO_DIR_TO_PUBLISH[target.rstrip("/")]
            is_dir = True
        else:
            pub_target = publish_target(target.rstrip("/") + "/index.html")
            is_dir = pub_target is not None
    if pub_target is None:
        raise ValueError(
            f"{src_file}: reference {url!r} resolves to repo path {target!r}, "
            "which has no publish target")
    if is_dir:
        pub_target = pub_target.rsplit("/index.html", 1)[0]
    out_dir = out_file.parent.relative_to(OUT)
    if pub_target == "":
        rel = "."  # site root
    else:
        rel = os.path.relpath(pub_target, str(out_dir))
    if trailing_slash and not rel.endswith("/"):
        rel += "/"
    return rel + frag


def rewrite_html(text: str, src_file: Path, out_file: Path) -> str:
    def sub(m):
        return m.group("attr") + remap_ref(m.group("url"), src_file, out_file) + m.group("q")
    return ATTR_RE.sub(sub, text)


def rewrite_js_imports(text: str, src_file: Path, out_file: Path) -> str:
    """Remap JS import specifiers. Unlike HTML href/src, a bare module
    specifier (e.g. "shared/config.js") is INVALID in browsers: ES imports
    must start with "/", "./" or "../". So a remapped downward path gets
    a "./" prefix."""
    def sub(m):
        url = remap_ref(m.group("url"), src_file, out_file)
        if not url.startswith((".", "/")):
            url = "./" + url
        return m.group("prefix") + url + m.group("q")
    return JS_IMPORT_RE.sub(sub, text)


def copy_text_with_remap(src: Path, dst: Path, kind: str):
    text = src.read_text(encoding="utf-8")
    if kind == "html":
        text = rewrite_html(text, src, dst)
    elif kind == "js-imports":
        text = rewrite_js_imports(text, src, dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(text, encoding="utf-8")


def verify_tree():
    """Every href/src in the publish tree must resolve to a file in it."""
    broken = []
    for path in sorted(OUT.rglob("*.html")):
        text = path.read_text(encoding="utf-8")
        for m in ATTR_RE.finditer(text):
            url = m.group("url").split("#")[0]
            if not url or url.startswith(("http://", "https://", "mailto:",
                                          "data:", "tel:")):
                continue
            target = os.path.normpath(str(path.parent / url))
            if not os.path.exists(target):
                broken.append(f"{path.relative_to(OUT)}: {url!r} -> missing {target}")
    if broken:
        print("BROKEN LINKS:")
        print("\n".join(broken))
        sys.exit(1)


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)

    # .nojekyll: GitHub Pages runs Jekyll by default, which consumes the
    # docs' Markdown twins (they carry front matter) as pages instead of
    # serving them as files — every "View as Markdown" link 404d live.
    # An empty .nojekyll at the site root disables Jekyll entirely.
    (OUT / ".nojekyll").touch()

    # Landing -> publish root (HTML + CSS + JS, refs remapped).
    for name, kind in (("index.html", "html"), ("landing.css", "html"),
                       ("landing.js", "js-imports")):
        copy_text_with_remap(UI / "landing" / name, OUT / name, kind)

    # Landing assets (hero folder image). Sidecar JSONs from generation are
    # metadata, not site files, so they are not published. The lossless
    # source PNG is kept in the repo as the master but not published —
    # the WebP is the served file.
    shutil.copytree(UI / "landing" / "assets", OUT / "assets",
                    ignore=shutil.ignore_patterns("*.json", "media-generation-*.png"))

    # Shared + vendor: verbatim (siblings in both layouts, so their
    # ../vendor/ and ./config.js references resolve unchanged).
    shutil.copytree(UI / "shared", OUT / "shared")
    shutil.copytree(UI / "vendor", OUT / "vendor")

    # App: freshly built dist, verbatim except "../landing/" -> "../"
    # (in the publish layout the landing lives at the site root).
    shutil.copytree(UI / "app" / "dist", OUT / "app")
    replaced = 0
    for js in OUT.glob("app/assets/*.js"):
        text = js.read_text(encoding="utf-8")
        n = text.count('"../landing/"')
        if n:
            js.write_text(text.replace('"../landing/"', '"../"'),
                          encoding="utf-8")
            replaced += n
    remaining = sum(
        p.read_text(encoding="utf-8").count("../landing/")
        for p in OUT.glob("app/assets/*.js"))
    assert replaced == 1 and remaining == 0, (
        f"expected exactly 1 '../landing/' in dist (the sidebar Landing "
        f"href — the prose no longer prints the path), replaced {replaced}, "
        f"remaining {remaining}")
    # "../docs/" is correct as-is from publish/app/ -> publish/docs/.

    # Docs: content/ with refs remapped, plus the docs root files.
    (OUT / "docs").mkdir(parents=True, exist_ok=True)
    for name in ("docs.css", "docs.js", "search-index.json", "llms.txt"):
        shutil.copy2(UI / "docs" / name, OUT / "docs" / name)
    for src in sorted((UI / "docs" / "content").rglob("*")):
        if not src.is_file():
            continue
        rel = src.relative_to(UI / "docs" / "content")
        dst = OUT / "docs" / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if src.suffix == ".html":
            copy_text_with_remap(src, dst, "html")
        else:
            shutil.copy2(src, dst)

    verify_tree()
    n_files = sum(1 for _ in OUT.rglob("*") if _.is_file())
    n_bytes = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"publish tree: {n_files} files, {n_bytes} bytes -> {OUT}")
    print("link check: PASS (every href/src resolves inside the tree)")


if __name__ == "__main__":
    main()
