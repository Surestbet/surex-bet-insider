# SUREX BET INSIDER — historical data sources

## Football Charts: 92-league results archive

- Dataset: Football Match Results and Goal Timing, 92 Leagues (2023–2026), version 2026.12.
- Source: https://github.com/ddevetak/football-results-dataset
- Archive: https://raw.githubusercontent.com/ddevetak/football-results-dataset/main/football_results.csv
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0).
- Coverage described by the publisher: 76,805 matches from 92 leagues in 42 countries, covering three completed seasons.
- Attribution: **Data by football-charts.com**. Dataset author/citation: Damir Devetak, *Football Match Results and Goal Timing, 92 Leagues (2023–2026)*, 2026, DOI: https://doi.org/10.5281/zenodo.22295583.

The archive is used as historical full-time goal evidence for Poisson analysis and time-ordered backtesting. It does not provide injuries, confirmed lineups, or bookmaker closing odds. Those fields are not inferred from the historical file.

## OpenFootball

- Source: https://github.com/openfootball/football.json
- Licence: public domain / CC0 as described by the project.
- Used as a second historical source for the competitions and seasons it covers.

## Important limits

- Historical coverage is not a guarantee that every current fixture, club spelling, competition, or season is represented.
- Results are deduplicated by date and normalized home/away club names before combining sources.
- The model only trains on results dated before the fixture being evaluated.
- Venue-specific minimum sample checks remain in force. If reliable evidence is missing, SUREX returns NO PICK.
- football-data.co.uk is not automatically ingested into this public service because its stated terms restrict commercial use and automated data-training use; seek permission before any such use.
