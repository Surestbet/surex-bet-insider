# SUREX BET INSIDER — Poisson backtesting (stage 1)

This research pipeline is deliberately **Poisson-only**. It does not use Elo, machine learning, Gemini, Kickscore, bookmaker odds, or exact-score picks.

## 1. Download historical flat files

From the repository root, run:

```bash
python research/poisson_backtest.py --download
```

This downloads completed and scheduled match JSON files from OpenFootball into `data/historical/openfootball/`. The source publishes public-domain match data (CC0) and its latest-season files are updated daily when upstream data is refreshed. Missing seasons/leagues are skipped; the script reports them.

Default leagues: English Premier League and Championship, Spanish La Liga, German Bundesliga, Italian Serie A and French Ligue 1. You can choose other league codes:

```bash
python research/poisson_backtest.py --download --seasons 2021-22,2022-23,2023-24,2024-25 --leagues eng.1,eng.2,esp.1
```

## 2. Add other flat files

The loader accepts:
- OpenFootball JSON: `matches[]` with `date`, `team1`, `team2`, and `score.ft`.
- CSV with either common columns `Date,HomeTeam,AwayTeam,FTHG,FTAG,Div` or normalized `date,home,away,home_goals,away_goals,league`.

Put files under `data/historical/` (or pass `--data-dir`).

## 3. Event data

StatsBomb publishes selected event and lineup JSON files in its Open Data repository. These are a separate optional research archive, not a prediction input in this version. The terms ask users publishing insights based on the data to credit StatsBomb and use its logo. Confirm that the intended use is permitted before incorporating this dataset into a public/commercial app. Source: https://github.com/hudl/open-data

**Important:** Poisson here is estimated from historical full-time goals only. Event data is kept separate and is not used to calculate picks, because adding xG/event-derived features would change the model inputs and require a separately validated design.

## 4. Run chronological backtest

```bash
python research/poisson_backtest.py
```

The test is walk-forward: each match is predicted only from earlier matches in the same competition. It uses smoothed home/away scoring and conceding rates, requires at least 30 prior league matches and at least five prior home/away matches for each team, and writes `reports/poisson_backtest.csv`.

The report includes expected goals (`lambda_home`, `lambda_away`), 1X2 probabilities, Over 2.5 and BTTS probabilities, actual outcomes, and 1X2 Brier score. No bookmaker odds are used in model fitting. Odds comparison belongs in the later daily-context stage.

## Data quality and limitations

- The public-domain OpenFootball dataset is not a guaranteed complete feed; check downloaded league/season coverage.
- Insufficient history means no prediction, not a fabricated pick.
- The script is a research/backtest stage, not yet connected to the live app or Supabase.
- Probabilities are estimates, not guarantees.
