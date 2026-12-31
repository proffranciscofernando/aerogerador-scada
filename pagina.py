"""Gather the published results into docs/dados.json and pack the records into docs/medicoes.bin."""
import json

import numpy as np
import pandas as pd

import dados

MISSING = 65535


def pack(d):
    """Five little-endian uint16 columns with one slot per 10 minutes of the year; 65535 marks a gap.
    Wind and direction are floored, so no record crosses into the next band or sector.
    Order: (power + 10) * 10, wind * 100, expected * 10, direction * 10, state index."""
    grid = pd.date_range("2018-01-01", "2018-12-31 23:50", freq="10min")
    cols = pd.DataFrame({
        "p": (d["potencia_kw"] + 10) * 10, "v": np.floor(d["vento_ms"] * 100), "e": d["esperada_kw"] * 10,
        "d": np.floor(d["direcao_graus"] * 10), "s": d["estado"].map(dados.STATES.index)}).set_index(d["instante"])
    return cols.round().reindex(grid).fillna(MISSING).to_numpy(dtype="<u2").T.tobytes()


def main():
    read = lambda n: json.loads((dados.ROOT / "resultados" / n).read_text(encoding="utf-8"))
    out = {"analise": read("analise.json"), "modelo": read("modelo.json")}
    (dados.ROOT / "docs").mkdir(exist_ok=True)
    (dados.ROOT / "docs" / "dados.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    (dados.ROOT / "docs" / "medicoes.bin").write_bytes(pack(dados.load()))


if __name__ == "__main__":
    main()
