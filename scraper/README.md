# The Polite Scraper

A small Node.js 20+ scraper for the **Books to Scrape** practice sandbox. It follows the first three catalogue pages, discovers book links from each page's own `next` link, visits each unique book page, validates records with Zod, and writes clean JSON plus an honest run report.

## Target classification

- **Target:** https://books.toscrape.com/ (Books to Scrape).
- **Why this target:** the linked ToScrape site describes Books to Scrape as a sandbox built for scraping practice. This assignment is limited to that practice environment.
- **Scope:** the first three catalogue pages only; expected discovery is 60 unique books.
- **Data collected:** title, canonical product URL, displayed price, availability, star rating, description when present, source catalogue URL, and fetch timestamp.
- **Robots check:** the program requests `https://books.toscrape.com/robots.txt` once on the first run and saves the observed HTTP status/result in `cache/robots-check.json`. Record the actual result here after your first run; do not assume that a missing robots file grants permission.
- **Ethics:** this scraper is for the named practice sandbox only. I will not reuse this code on another site without checking its rules and terms first.

## Requirements

- Node.js 20+
- npm
- Internet access for the first uncached run

## Install and run

From this directory:

```bash
npm install
npm start
```

The scraper caches every successful HTML response. Run it again to verify that it reads from cache and does not create duplicate records.

## Outputs

- `cache/`: cached HTML and the one-time robots check (ignored by Git).
- `output/books.json`: schema-validated, normalized records.
- `output/errors.json`: invalid records and page failures with reasons.
- `output/run-report.json`: timing, fetch/cache counts, valid/invalid records, and failed pages.

## Record schema

Each valid record contains the eight raw fields `title`, `product_url`, `price_text`, `availability_text`, `rating_text`, `description`, `source_page`, and `fetched_at`, plus normalized numeric `price_gbp`.

## Politeness and failure handling

- Identifying user-agent: `FlyRankInternship-A9/1.0 (+https://github.com/Ziyaxoxo/typing-speed-game-demo)`.
- 8-second request timeout.
- At least 500 ms between real network requests.
- Successful responses are cached and reused on later runs.
- HTTP 5xx and timeout errors receive one retry; 403 and 404 are not retried.
- One failed detail page is logged and skipped; it does not stop other pages.
- Every record is validated before it enters `books.json`.

## Honest limitation

The first run requires network access and depends on the sandbox's HTML structure. Selectors may need maintenance if the practice site changes. The live run report and robots result must be generated on the machine where the scraper is run; no sample run is represented as having happened in this repository yet.

## Browser decision

No browser is needed: the catalogue and product data are already present in the HTML returned by the server. A browser would add cost and complexity without adding information for this assignment.

## Ethics note

Use an official API when one exists. Never bypass logins, paywalls, or blocks. Collect only the data needed for the stated purpose, identify the client honestly, and keep requests slow and bounded.
