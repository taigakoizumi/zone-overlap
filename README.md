# Zone Overlap

Compare **unlimited IANA time zones** on a clean 24-hour overlap grid directly inside Obsidian — completely offline and free of ads or paywalls. **Zone Overlap** highlights golden working-hour windows where everyone is available, handles **Daylight Saving Time (DST)** and fractional offsets (such as `UTC+5:30` IST and `UTC+5:45` NPT) accurately for any date, and copies a crisp multi-timezone meeting proposal in **one tap**.

Completely **standalone** (zero external plugins, zero network requests), desktop & mobile friendly, and available in **5 languages**: **English**, **Simplified Chinese (简体中文)**, **German (Deutsch)**, **Russian (Русский)**, and **Japanese (日本語)**.

![Zone Overlap 24-hour timeline planner](docs/screenshot.png)

---

## Features

- **24-hour visual overlap grid**: Instantly spot **golden hours** (everyone inside working hours, green dot & cells), **flexible hours** (amber), and **off hours** (muted slate), with midnight day-boundary dividers and `+1` / `-1` day-shift indicators.
- **One-click Best overlap finder**: Jump straight to the highest-scoring time slot based on every row's working hours (or run the command `Zone Overlap: Copy best overlap slot for today` without even opening the tab).
- **Accurate DST & fractional offset math**: Powered by the runtime's built-in `Intl.DateTimeFormat` for any selected date — including 30- and 45-minute offset zones (`Asia/Kolkata`, `Asia/Kathmandu`, `Australia/Adelaide`).
- **One-tap meeting proposal copy & insert**:
  - Toggle **List** (multi-line Markdown bullets with start–end ranges, abbreviations, UTC offsets, and day shifts) or **One-line** (`15:00 GMT / 16:00 CET / 12:00 BRT / 10:00 EST`).
  - Switch **24h / 12h**, `:00 / :30` starts, and `30m / 45m / 60m / 90m / 2h` durations, add an optional meeting title, then **Copy** or **Insert** straight into the active Markdown editor.
- **Unlimited groups & custom working hours in plain Markdown**: Save multiple teams in `Zone Overlap.md` (auto-created on first edit — zero file clutter until you customize), reorder the base time zone with one click, and revert changes anytime with **Undo (`Z`)** and external-edit conflict protection.
- **54 built-in city presets + any valid IANA ID**: Pick quickly from common global cities or type any IANA identifier with a custom display label (e.g. `Alex · New York`) and per-row working hours.
- **Embed inside any note** via a `zone-overlap` fenced code block.

---

## Plain Markdown format

Saved teams live in `Zone Overlap.md`:

```markdown
# Zone Overlap

## Product Team
- London | Europe/London | 09:00-18:00
- Berlin | Europe/Berlin | 09:00-18:00
- Sao Paulo | America/Sao_Paulo | 09:00-18:00
- New York | America/New_York | 09:00-18:00

## APAC + US West
- Tokyo | Asia/Tokyo | 09:00-18:00
- Bengaluru | Asia/Kolkata | 09:00-18:00
- Sydney | Australia/Sydney | 09:00-18:00
- San Francisco | America/Los_Angeles | 09:00-18:00
```

---

## Embedding in notes

Add an interactive comparison strip right inside a meeting or travel note:

````markdown
```zone-overlap
title: Release kickoff
date: 2026-12-15
time: 14:00
duration: 60
format: 24h
- London | Europe/London | 09:00-18:00
- Berlin | Europe/Berlin | 09:00-18:00
- New York | America/New_York | 09:00-18:00
```
````

---

## Commands

| Command | Action |
| :--- | :--- |
| `Zone Overlap: Open overlap planner tab` | Open the 24-hour overlap planner in a workspace tab |
| `Zone Overlap: Open overlap planner popup` | Open the overlap planner in a quick modal window |
| `Zone Overlap: Copy best overlap slot for today` | Copy today's best overlapping meeting slot directly to the clipboard |

---

## Support development

Zone Overlap is free and open source under the MIT License. If it saves you from timezone math every week, you can support ongoing maintenance here:

- [Buy Me a Coffee](https://buymeacoffee.com/taigakoizumi)

---

## 日本語概要

**Zone Overlap** は、**無制限の IANA タイムゾーンを 24 時間グリッド上で並べて比較し、全員の稼働時間が重なるゴールデン時間帯をひと目で探して候補文を 1 タップコピーできる**実用プラグインです（完全オフライン・他プラグイン不要・モバイル対応・5 言語対応）。

- **サマータイム（DST）・30分/45分時差に自動対応**：任意の日付で `America/New_York`・`Europe/Berlin`・`Asia/Kolkata`（`UTC+5:30`）などを正確に換算し、日付跨ぎ（`+1` / `-1`）も明示します。
- **最適枠ジャンプ＆1タップ候補文コピー／挿入**：`:00 / :30`・`30m〜2h`・`24h / 12h`・箇条書き／1行形式を切り替え、**コピー**やアクティブなノートへの**挿入**ができます。
- **複数チームを `Zone Overlap.md` で一元管理**：都市ごとの稼働時間帯（例：`09:00-18:00`）や基準都市の切替、Undo（`Z`）、```` ```zone-overlap ```` コードブロックでのノート埋め込みにも対応しています。

---

## License

[MIT](LICENSE)
