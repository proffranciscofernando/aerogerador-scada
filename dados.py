"""Load the 2018 SCADA records of one wind turbine and classify each 10-minute interval."""
import hashlib
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).parent
CSV = ROOT / "dados" / "scada_2018.csv"
URL = ("https://raw.githubusercontent.com/proffranciscofernando/DataScience-PUCRio-MVP1/"
       "main/windturbine_scada_dataset.csv")
SHA256 = "f92c33c1cc199756b759fec251eeddc506f35d6a9e47ede034fc3e339a7c46d5"
HOURS = 10 / 60  # each record covers ten minutes
NEAR_CURVE = 0.80  # analyst's choice: below this share of the curve, output counts as low
STATES = ["sem_vento", "parada_com_vento", "abaixo_da_curva", "perto_da_curva"]


def download():
    if not CSV.exists():
        CSV.parent.mkdir(exist_ok=True)
        with urllib.request.urlopen(URL, timeout=90) as r:
            CSV.write_bytes(r.read())
    if hashlib.sha256(CSV.read_bytes()).hexdigest() != SHA256:
        raise ValueError(f"{CSV} differs from the file used in this study")


def state(power, expected):
    """Every record gets exactly one state; none is dropped."""
    return np.select(
        [expected <= 0, power <= 0, power < NEAR_CURVE * expected],
        STATES[:3], default=STATES[3])


def load():
    download()
    d = pd.read_csv(CSV)
    d.columns = ["instante", "potencia_kw", "vento_ms", "esperada_kw", "direcao_graus"]
    # Day first. Letting pandas guess swaps day and month on days 1 to 12.
    d["instante"] = pd.to_datetime(d["instante"], format="%d %m %Y %H:%M")
    d = d.sort_values("instante", ignore_index=True)
    d["energia_mwh"] = d["potencia_kw"] * HOURS / 1000
    d["esperada_mwh"] = d["esperada_kw"] * HOURS / 1000
    d["perda_mwh"] = d["esperada_mwh"] - d["energia_mwh"]
    d["estado"] = state(d["potencia_kw"], d["esperada_kw"])
    return d
