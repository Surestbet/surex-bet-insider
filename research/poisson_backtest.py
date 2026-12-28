#!/usr/bin/env python3
"""Poisson-only football backtest. Uses historical goals only; no Elo, ML or odds inputs."""
from __future__ import annotations
import argparse, csv, json, math, time, urllib.request, urllib.error, zipfile, io
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "historical"
CHARTS_TO_OPENFOOTBALL = {
    "premier": "en.1", "cha": "en.2", "eng1": "en.3", "eng2": "en.4",
    "spain1": "es.1", "spain2": "es.2", "germany1": "de.1", "germany2": "de.2",
    "italy1": "it.1", "italy2": "it.2", "france1": "fr.1", "france2": "fr.2",
    "holland1": "nl.1", "portugal1": "pt.1", "turkey1": "tr.1",
}

def download_bytes(url, timeout=45, attempts=5):
    """Retry transient upstream errors without retrying missing files."""
    last_error = None
    for attempt in range(attempts):
        req = urllib.request.Request(url, headers={"User-Agent": "SUREX-BET-INSIDER-Poisson/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code not in (429, 500, 502, 503, 504) or attempt == attempts - 1:
                raise
        except (urllib.error.URLError, TimeoutError) as exc:
            last_error = exc
            if attempt == attempts - 1:
                raise
        wait = min(20, 2 ** (attempt + 1))
        print(f"Temporary download issue ({last_error}); retrying in {wait}s: {url}")
        time.sleep(wait)
    raise RuntimeError(f"Could not download {url}: {last_error}")


def fetch_openfootball(seasons, leagues):
    out = DATA / "openfootball"
    out.mkdir(parents=True, exist_ok=True)
    for season in seasons:
        for league in leagues:
            url = f"https://raw.githubusercontent.com/openfootball/football.json/master/{season}/{league}.json"
            target = out / f"{season}_{league}.json"
            try:
                target.write_bytes(download_bytes(url, timeout=45, attempts=4))
                print(f"Downloaded {season}/{league}")
            except Exception as exc:
                print(f"Skipped {season}/{league}: {exc}")

def fetch_footballcharts():
    """Download the openly licensed 92-league Football Charts results archive."""
    out = DATA / "footballcharts"
    out.mkdir(parents=True, exist_ok=True)
    target = out / "football_results.csv"
    url = "https://raw.githubusercontent.com/ddevetak/football-results-dataset/main/football_results.csv"
    payload = download_bytes(url, timeout=60, attempts=6)
    if len(payload) < 100_000:
        raise RuntimeError("Football Charts archive was unexpectedly small; refusing to replace the local copy.")
    target.write_bytes(payload)
    print(f"Downloaded Football Charts 92-league archive ({len(payload):,} bytes)")


def read_openfootball(path):
    payload = json.loads(path.read_text(encoding="utf-8"))
    # Filenames are <season>_<competition-code>.json; pool all seasons
    # under the stable competition code so history does not reset each year.
    league = path.stem.split("_", 1)[1] if "_" in path.stem else path.stem
    rows = []
    for m in payload.get("matches", []):
        raw_score = m.get("score")
        score = raw_score.get("ft") if isinstance(raw_score, dict) else raw_score if isinstance(raw_score, list) else None
        if not isinstance(score, list) or len(score) != 2:
            continue
        try:
            d = date.fromisoformat(m["date"])
            hg, ag = int(score[0]), int(score[1])
            home, away = str(m["team1"]).strip(), str(m["team2"]).strip()
        except (KeyError, TypeError, ValueError):
            continue
        if home and away and hg >= 0 and ag >= 0:
            rows.append({"date": d, "league": league, "home": home, "away": away, "hg": hg, "ag": ag})
    return rows

def read_csv_file(path):
    rows = []
    with path.open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for r in reader:
            try:
                # Football Charts schema (CC BY 4.0), football-data schema, or normalized CSV.
                if r.get("match_date") and r.get("home_team") and r.get("away_team"):
                    d = date.fromisoformat(r["match_date"][:10])
                    home = r["home_team"].strip()
                    away = r["away_team"].strip()
                    hg = int(r["home_goals"])
                    ag = int(r["away_goals"])
                    league = (r.get("league") or path.stem).strip()
                    league = CHARTS_TO_OPENFOOTBALL.get(league, league)
                else:
                    d = date.fromisoformat(r.get("Date", r.get("date", ""))[:10])
                    home = (r.get("HomeTeam") or r.get("home") or "").strip()
                    away = (r.get("AwayTeam") or r.get("away") or "").strip()
                    hg = int(r.get("FTHG", r.get("home_goals", "")))
                    ag = int(r.get("FTAG", r.get("away_goals", "")))
                    league = (r.get("Div") or r.get("league") or path.stem).strip()
                if home and away and hg >= 0 and ag >= 0:
                    rows.append({"date": d, "league": league, "home": home, "away": away, "hg": hg, "ag": ag})
            except (ValueError, TypeError):
                continue
    return rows

def norm_team(value):
    return "".join(ch.lower() for ch in value if ch.isalnum())


def load_matches(folder):
    matches = []
    for p in sorted(folder.rglob("*")):
        if p.suffix.lower() == ".json":
            try: matches.extend(read_openfootball(p))
            except (OSError, json.JSONDecodeError): pass
        elif p.suffix.lower() == ".csv":
            try: matches.extend(read_csv_file(p))
            except OSError: pass
    # Merge overlapping source rows once by competition/date/home/away.
    unique = {}
    for match in matches:
        key = (match["league"], match["date"], norm_team(match["home"]), norm_team(match["away"]))
        unique.setdefault(key, match)
    return sorted(unique.values(), key=lambda x: x["date"])

def poisson_pmf(k, lam):
    return math.exp(-lam) * (lam ** k) / math.factorial(k)

def probabilities(lh, la, cap=10):
    hp = [poisson_pmf(k, lh) for k in range(cap + 1)]
    ap = [poisson_pmf(k, la) for k in range(cap + 1)]
    home = draw = away = over = btts = 0.0
    for h, ph in enumerate(hp):
        for a, pa in enumerate(ap):
            p = ph * pa
            if h > a: home += p
            elif h == a: draw += p
            else: away += p
            if h + a >= 3: over += p
            if h > 0 and a > 0: btts += p
    # Account for the tiny omitted tail by normalizing the full joint grid.
    total = sum(hp) * sum(ap)
    ph, pd, pa = home/total, draw/total, away/total
    po, pb = over/total, btts/total
    return {"home": ph, "draw": pd, "away": pa,
            "double_chance_1x": ph + pd, "double_chance_x2": pd + pa,
            "double_chance_12": ph + pa,
            "over25": po, "under25": 1-po,
            "btts_yes": pb, "btts_no": 1-pb}

def predict_before(match, history, min_team_games=5, prior_weight=5.0):
    prior = [x for x in history if x["league"] == match["league"]]
    if len(prior) < 30: return None
    lg_home = sum(x["hg"] for x in prior) / len(prior)
    lg_away = sum(x["ag"] for x in prior) / len(prior)
    if lg_home <= 0 or lg_away <= 0: return None
    def team_rates(team, venue):
        games = [x for x in prior if (x["home"] == team if venue == "home" else x["away"] == team)]
        if len(games) < min_team_games: return None
        scored_key, conceded_key = ("hg", "ag") if venue == "home" else ("ag", "hg")
        n = len(games)
        scored = (sum(x[scored_key] for x in games) + prior_weight * (lg_home if venue == "home" else lg_away)) / (n + prior_weight)
        conceded = (sum(x[conceded_key] for x in games) + prior_weight * (lg_away if venue == "home" else lg_home)) / (n + prior_weight)
        return scored, conceded
    h = team_rates(match["home"], "home")
    a = team_rates(match["away"], "away")
    if not h or not a: return None
    # Home attack vs away defensive weakness; away attack vs home defensive weakness.
    lam_h = lg_home * (h[0] / lg_home) * (a[1] / lg_home)
    lam_a = lg_away * (a[0] / lg_away) * (h[1] / lg_away)
    return probabilities(max(0.05, lam_h), max(0.05, lam_a)), lam_h, lam_a

def brier_multiclass(p, actual):
    return sum((p[k] - (1.0 if k == actual else 0.0))**2 for k in ("home","draw","away")) / 3

def run_backtest(matches):
    history_by_league, scored = defaultdict(list), []
    # Group by date so fixtures played on the same calendar day cannot leak
    # one another's results into the training data. Keep histories partitioned
    # by competition to avoid repeatedly scanning the full 92-league archive.
    by_date = defaultdict(list)
    for match in matches:
        by_date[match["date"]].append(match)
    for match_day in sorted(by_date):
        day_matches = by_date[match_day]
        day_results = []
        for m in day_matches:
            result = predict_before(m, history_by_league[m["league"]])
            if result:
                p, lh, la = result
                actual = "home" if m["hg"] > m["ag"] else "draw" if m["hg"] == m["ag"] else "away"
                day_results.append({
                    "date": m["date"].isoformat(), "league": m["league"], "home": m["home"], "away": m["away"],
                    "lambda_home": round(lh, 3), "lambda_away": round(la, 3),
                    "p_home": round(p["home"], 4), "p_draw": round(p["draw"], 4), "p_away": round(p["away"], 4),
                    "p_over25": round(p["over25"], 4), "p_btts_yes": round(p["btts_yes"], 4),
                    "actual": actual, "actual_over25": int(m["hg"] + m["ag"] >= 3),
                    "actual_btts": int(m["hg"] > 0 and m["ag"] > 0),
                    "brier_1x2": brier_multiclass(p, actual)
                })
        scored.extend(day_results)
        for m in day_matches:
            history_by_league[m["league"]].append(m)
    return scored
def main():
    parser = argparse.ArgumentParser(description="SUREX Poisson historical backtest")
    parser.add_argument("--download", action="store_true", help="Download OpenFootball flat-file JSON archives")
    parser.add_argument("--seasons", default="2022-23,2023-24,2024-25,2025-26,2026-27")
    parser.add_argument("--leagues", default="en.1,en.2,en.3,en.4,es.1,es.2,de.1,de.2,it.1,it.2,fr.1,fr.2,uefa.cl,nl.1,pt.1,mx.1,tr.1")
    parser.add_argument("--data-dir", type=Path, default=DATA)
    args = parser.parse_args()
    if args.download:
        fetch_openfootball(args.seasons.split(","), args.leagues.split(","))
        fetch_footballcharts()
    matches = load_matches(args.data_dir)
    if not matches:
        raise SystemExit(f"No completed matches found in {args.data_dir}. Download data or add CSV/JSON files.")
    results = run_backtest(matches)
    out = ROOT / "reports" / "poisson_backtest.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    if results:
        with out.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(results[0]))
            writer.writeheader(); writer.writerows(results)
        avg = sum(x["brier_1x2"] for x in results) / len(results)
        print(f"Matches loaded: {len(matches)} | Predictions backtested: {len(results)}")
        print(f"Distinct competitions in history: {len({x['league'] for x in matches})}")
        print(f"Mean 1X2 Brier score: {avg:.5f} (lower is better)")
        print(f"Report: {out}")
    else:
        print(f"Matches loaded: {len(matches)} | No backtest predictions. More prior history is required.")

if __name__ == "__main__":
    main()
