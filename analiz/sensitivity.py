"""Reproduce the additional analyses of Sections 4.2, 4.3, 4.6 and the follow-up summary of Section 4.7.

H1-H3 are in analiz.py; the analyses behind Tables S7-S8 and Figures 4-5 are in exploratory.py.
Usage: python sensitivity.py
"""
from pathlib import Path
import numpy as np
import pandas as pd
import statsmodels.api as sm
import statsmodels.formula.api as smf
from scipy import stats

# Finds the folder that holds data/ (the data package, or this repository once the shared data are copied into it)
root = next((q for q in Path(__file__).resolve().parents if (q / "data/deney_tamamlayanlar.csv").exists()), None)
if root is None:
    raise SystemExit("data/deney_tamamlayanlar.csv not found: participant data are available from the "
                     "corresponding author on reasonable request.")
SURFACES = ["zemin", "duvar", "tavan", "masa"]          # floor, walls, ceiling, desk tops
CUE = {"duvar": "BC", "tavan": "C", "masa": "CD"}       # cards naming recycled content or real wood (Table S6)
CARPET = 670.8                                           # carpet tile (floor A), kg CO2e for 120 m2

d = pd.read_csv(root / "data/deney_tamamlayanlar.csv", encoding="utf-8-sig")
d = d[d.dikkat_gecti].reset_index(drop=True)
partial = pd.read_csv(root / "data/deney_yarida_kalan_asama1.csv", encoding="utf-8-sig")
packages = pd.read_csv(root / "data/paket_tablosu.csv", encoding="utf-8-sig")
assert len(d) == 161 and len(partial) == 17


def compare(x, column="a1_karbon"):
    """Early (B) minus late (A): difference, 95% CI (Welch), Cohen's d with 95% CI, p."""
    a, b = x.loc[x.grup == "A", column], x.loc[x.grup == "B", column]
    na, nb = len(a), len(b)
    t = stats.ttest_ind(b, a, equal_var=False)
    ci = t.confidence_interval()
    sd = np.sqrt(((na - 1) * a.var() + (nb - 1) * b.var()) / (na + nb - 2))
    es = (b.mean() - a.mean()) / sd
    se = np.sqrt((na + nb) / (na * nb) + es ** 2 / (2 * (na + nb)))
    return (f"n = {na}/{nb}; difference = {b.mean() - a.mean():.0f} [{ci.low:.0f}, {ci.high:.0f}]; "
            f"d = {es:.2f} [{es - 1.96 * se:.2f}, {es + 1.96 * se:.2f}]; p = {t.pvalue:.3f}")


def odds(model, term):
    lo, hi = np.exp(model.conf_int().loc[term])
    return f"OR = {np.exp(model.params[term]):.2f} [{lo:.2f}, {hi:.2f}], p = {model.pvalues[term]:.3f}"


def gee(formula, data):
    return smf.gee(formula, "student", data, family=sm.families.Binomial(),
                   cov_struct=sm.cov_struct.Exchangeable()).fit()


print("## Section 4.2: Stage 1 package carbon, early minus late (kg CO2e)")
print("All participants:", compare(d))
print("Years 3-4 only:", compare(d[d.sinif.isin(["3", "4"])]))
print("With unfinished sessions:", compare(pd.concat([d, partial])))
carpet = (d.a1_zemin == "A").astype(int)
print("Carpet tile halved:", compare(d.assign(k=d.a1_karbon - 0.5 * CARPET * carpet), "k"))
print("Carpet tile doubled:", compare(d.assign(k=d.a1_karbon + CARPET * carpet), "k"))
floor = packages.groupby("zemin").karbon_kg.min()
floor = floor - floor.min() + 339.6                      # floor carbon by option; linoleum (B) = 339.6
print("Without the floor:", compare(d.assign(k=d.a1_karbon - d.a1_zemin.map(floor)), "k"))

print("\n## Section 4.3: budget")
print(f"Share of the budget used: {d.a1_maliyet.mean() / 1.3e6:.1%}; "
      f"participants choosing the lowest-carbon package: {(d.a1_karbon <= packages.karbon_kg.min() + .01).sum()}")

print("\n## Section 4.6: environmental priority and package carbon")
for label, x in [("All", d), ("Late (A)", d[d.grup == "A"]), ("Early (B)", d[d.grup == "B"])]:
    r = stats.spearmanr(x.puan_cevre, x.a1_karbon)
    print(f"{label}: Spearman rho = {r.statistic:.2f}, p = {r.pvalue:.3f}")
years = d[d.sinif.isin(["2", "3", "4"])]              # the single master's student is left out
print(f"Year of study, Kruskal-Wallis p = {stats.kruskal(*[g.a1_karbon for _, g in years.groupby('sinif')]).pvalue:.3f}")
print(f"Sustainability course, Kruskal-Wallis p = {stats.kruskal(*[g.a1_karbon for _, g in d.groupby('cevre_dersi')]).pvalue:.3f}")
print(d.groupby("cevre_dersi").a1_karbon.agg(["size", "mean"]).round(0).to_string())
d["cues"] = sum(d["a1_" + s].isin(list(o)).astype(int) for s, o in CUE.items())
r = stats.spearmanr(d.puan_cevre, d.cues)
print(f"Priority and number of recycled/real-wood choices: rho = {r.statistic:.2f}, p = {r.pvalue:.3f}")
d["priority"] = (d.puan_cevre - d.puan_cevre.mean()) / d.puan_cevre.std()
for f in ["a1_karbon ~ priority", "a1_karbon ~ priority + cues"]:
    m = smf.ols(f, d).fit(cov_type="HC3")
    print(f, "|", "; ".join(f"{k}: {m.params[k]:.0f} [{m.conf_int().loc[k, 0]:.0f}, {m.conf_int().loc[k, 1]:.0f}], "
                            f"p = {m.pvalues[k]:.3f}" for k in m.params.index[1:]))

x = pd.concat([pd.DataFrame({
    "student": d.katilimci_id, "early": (d.grup == "B").astype(int), "surface": s,
    "env": (d["olcut_" + s] == "Çevresel etki").astype(int),
    "cue": d["a1_" + s].isin(list(CUE.get(s, ""))).astype(int),
    "cue_lino": d["a1_" + s].isin(list(CUE.get(s, "B"))).astype(int)}) for s in SURFACES])
x = x.sort_values(["student", "surface"]).reset_index(drop=True)
three = x[x.surface != "zemin"]
print("\n## Section 4.6: recycled content or real wood, by decisive criterion (GEE, adjusted for surface)")
print("All:", odds(gee("cue ~ env + C(surface)", three), "env"))
print("Early (B):", odds(gee("cue ~ env + C(surface)", three[three.early == 1]), "env"))
print("Late (A):", odds(gee("cue ~ env + C(surface)", three[three.early == 0]), "env"))
print(f"Group x criterion interaction: p = {gee('cue ~ env * early + C(surface)', three).pvalues['env:early']:.2f}")
print("Linoleum added, all four surfaces:", odds(gee("cue_lino ~ env + C(surface)", x), "env"))
walls = d[d.olcut_duvar == "Çevresel etki"].a1_duvar.value_counts()
print("Wall choices where environmental impact was decisive:", walls.to_dict())

print("\n## Section 4.5: points for environmental impact by group")
a, b = d.loc[d.grup == "A", "puan_cevre"], d.loc[d.grup == "B", "puan_cevre"]
print(f"A = {a.mean():.1f}, B = {b.mean():.1f}, Welch p = {stats.ttest_ind(b, a, equal_var=False).pvalue:.2f}")

print("\n## Section 4.7: Spearman's rho with the carbon order, without -> with carbon values (medians)")
s3 = pd.read_csv(root / "data/izleme_anketi_kodlama_TableS3.csv", encoding="utf-8-sig")
for name in [c for c in s3.columns if "ranking (" in c]:
    rho = s3[name].str.extract(r"\((-?[\d.]+) \u2192 (-?[\d.]+)\)").astype(float)
    group = rho[0].groupby(s3["Group"]).median()
    print(f"{name}: {rho[0].median():.1f} -> {rho[1].median():.1f}; before, A = {group['A']:.1f}, B = {group['B']:.1f}; "
          f"rankings matching the carbon order at the end: {(rho[1] == 1).sum()} of {len(rho)}")
