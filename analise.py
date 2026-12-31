"""Energy produced, energy lost and the stops behind the loss. Writes resultados/analise.json."""
import json
import re

import banco
import dados


def queries():
    text = (dados.ROOT / "consultas.sql").read_text(encoding="utf-8")
    return dict(re.findall(r"-- name: (\w+)\n(.*?;)", text, flags=re.S))


def run(con, sql):
    cur = con.execute(sql)
    names = [c[0] for c in cur.description]
    return [dict(zip(names, r)) for r in cur]


def stops(d):
    """Runs of consecutive 10-minute records stopped with wind. A gap in the data ends a run."""
    s = d[d["estado"] == "parada_com_vento"]
    run_id = (s["instante"].diff().dt.total_seconds() != 600).cumsum()
    g = s.groupby(run_id).agg(inicio=("instante", "min"), fim=("instante", "max"),
                              registros=("instante", "size"), perda_mwh=("perda_mwh", "sum"))
    g["horas"] = g["registros"] * dados.HOURS
    return g.sort_values("perda_mwh", ascending=False, ignore_index=True)


def main():
    d = dados.load()
    con = banco.build(d)
    out = {k: run(con, q) for k, q in queries().items()}
    con.close()
    p = stops(d)
    out["registros_ausentes"] = 365 * 144 - len(d)
    out["paradas"] = {"quantidade": len(p), "perda_total": p["perda_mwh"].sum(),
                      "perda_dez_maiores": p["perda_mwh"].head(10).sum(),
                      "maiores": [{**r, "inicio": r["inicio"].isoformat(), "fim": r["fim"].isoformat()}
                                  for r in p.head(10).to_dict("records")]}
    path = dados.ROOT / "resultados" / "analise.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    t = out["total"][0]
    print({k: round(v, 1) for k, v in t.items()}, "razao", round(t["energia"] / t["esperada"], 4))
    print(out["por_estado"]); print({k: v for k, v in out["paradas"].items() if k != "maiores"})


if __name__ == "__main__":
    main()
