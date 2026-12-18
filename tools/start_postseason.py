"""Postseason routine for the site (run from anywhere):
  1. refresh 2026 data (final regular-season scores, stats, lines incl. playoff lines)
  2. label the playoff as one week after the last regular-season week
  3. pull the playoff games that have both teams set + their spreads
  4. run the score model for that week, then the moneyline value check
  5. rebuild the website data (web/public/data)
Re-run after each playoff round: games already kicked off keep their locked picks.
Optional: python tools/start_postseason.py 16   to force the week number.
"""
import os, subprocess, sys
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
PY = sys.executable

def run(*args):
    print("\n>>> python " + " ".join(args), flush=True)
    r = subprocess.run([PY, *args])
    if r.returncode != 0:
        sys.exit(f"Step failed: {' '.join(args)}")

run("update_data.py", "--seasons", "2026")

if len(sys.argv) > 1:
    week = int(sys.argv[1])
else:
    lines = pd.read_csv("data/espnBetLines_2026.csv")
    week = int(lines.loc[lines["seasonType"] == "regular", "week"].max()) + 1
print(f"\n=== Playoff (labelled week {week}) ===", flush=True)

run("update_data.py", "--seasons", "2026", "--week", str(week), "--postseason",
    "--skip-qb", "--skip-lines", "--skip-team-stats", "--skip-model-inputs", "--skip-portal", "--skip-player-stats")
run("score_model.py", "--week", str(week))
run("moneyline_value.py", "--week", str(week))
run("export_web_data.py")
print(f"\nAll done: playoff picks (week {week}) are built. Commit and push in GitHub Desktop to publish.")
