"""How much of the coursework's R2 of 0.996 survives an honest test? Writes resultados/modelo.json."""
import json

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split

import dados

SEED, FIRST_TEST_MONTH = 7, 10
# Month and day are left out: a model tested on later months has never seen their values.
FEATURES = ["vento_ms", "esperada_kw", "dir_sen", "dir_cos", "hora"]


def features(d):
    a = np.deg2rad(d["direcao_graus"])
    return d.assign(dir_sen=np.sin(a), dir_cos=np.cos(a), hora=d["instante"].dt.hour)


def coursework_filter(d):
    """The original outlier filter, bug included: it bins by the target, drops every record below
    20 kW, and its last two bins overlap, which duplicates rows."""
    p, parts = d["potencia_kw"], []
    for low in range(20, 3400, 50):
        s = d[(p >= low) & (p < low + 50)]
        q = 0.96 if 20 < low < 30 else 0.92 if low == 20 else 0.985
        parts.append(s[(s["vento_ms"] < s["vento_ms"].quantile(q)) & (s["vento_ms"] > s["vento_ms"].quantile(.0001))])
    s = d[p >= 3300]
    parts.append(s[(s["vento_ms"] < s["vento_ms"].quantile(.985)) & (s["vento_ms"] > s["vento_ms"].quantile(.0001))])
    return pd.concat(parts, ignore_index=True)


def scores(y, pred):
    return {"r2": r2_score(y, pred), "mae_kw": mean_absolute_error(y, pred),
            "rmse_kw": root_mean_squared_error(y, pred), "n_teste": len(y)}


def fit_score(train, test):
    m = HistGradientBoostingRegressor(random_state=SEED).fit(train[FEATURES], train["potencia_kw"])
    return scores(test["potencia_kw"], m.predict(test[FEATURES]))


def curve(test):
    return scores(test["potencia_kw"], test["esperada_kw"])


def main():
    d = features(dados.load())
    f = coursework_filter(d)
    month = d["instante"].dt.month
    train, test = d[month < FIRST_TEST_MONTH], d[month >= FIRST_TEST_MONTH]
    ok = test[test["estado"] != "parada_com_vento"]
    out = {
        "filtro_original": {"linhas": len(f), "duplicadas": int(f.duplicated("instante").sum()),
                            "removidas": len(d) - f["instante"].nunique()},
        "escada": {
            "filtrado_aleatorio": fit_score(*train_test_split(f, test_size=.2, random_state=SEED)),
            "completo_aleatorio": fit_score(*train_test_split(d, test_size=.2, random_state=SEED)),
            "completo_temporal": fit_score(train, test)},
        "curva_no_mesmo_teste": curve(test),
        "sem_paradas_no_teste": {"modelo": fit_score(train, ok), "curva": curve(ok)},
        "mes_a_mes": [{"mes": m, "modelo": fit_score(d[month < m], d[month == m]), "curva": curve(d[month == m])}
                      for m in range(4, 13)]}
    path = dados.ROOT / "resultados" / "modelo.json"
    path.write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(json.dumps({k: v for k, v in out.items() if k != "mes_a_mes"}, indent=1))
    for r in out["mes_a_mes"]:
        print(r["mes"], *(round(r[k][s], 3) for k in ("modelo", "curva") for s in ("r2", "mae_kw")))


if __name__ == "__main__":
    main()
