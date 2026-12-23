# News Blog

Tägliches KI-Briefing: https://matthiasgander.github.io/news-blog/

- `content/JJJJ-MM-TT.md` - ein Briefing pro Tag, geschrieben von einer wiederkehrenden Claude-Aufgabe (täglich 9:00, Wien)
- `site/` - die Website
- `build.mjs` - baut `_site/` und den Index aller Tage

Jeder Push auf `main` veröffentlicht die Seite automatisch über GitHub Actions.

## Format eines Briefings

```markdown
# KI-Briefing - 23. Dezember 2026

**Heute in einem Satz:** ...

## 📄 Top 3 Paper (Must-Read)

### [Paper-Titel](https://arxiv.org/abs/...)
Autoren / Lab

- **TL;DR:** ...
- **Warum es wichtig ist:** ...
- **Kernergebnis:** ...
- **Lesetipp:** ...

## 📑 Ebenfalls lesenswert

- [Titel](https://...) - ein Satz

## 📰 Top News

- **Schlagzeile** - zwei Sätze Kontext - [Quelle](https://...)

## 🔭 Trend-Beobachtung

...
```

## Lokal ansehen

```
node build.mjs
python -m http.server 8123 -d _site
```
