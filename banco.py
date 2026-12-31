"""Build a small star schema in SQLite: one fact table and three dimensions."""
import sqlite3

import dados

DB = dados.ROOT / "resultados" / "aerogerador.sqlite"
SCHEMA = """
CREATE TABLE dim_data (data_id INTEGER PRIMARY KEY, data TEXT, mes INTEGER, dia INTEGER);
CREATE TABLE dim_setor (setor_id INTEGER PRIMARY KEY, inicio_graus INTEGER, fim_graus INTEGER);
CREATE TABLE dim_estado (estado_id INTEGER PRIMARY KEY, estado TEXT UNIQUE);
CREATE TABLE fato_medicao (
  instante TEXT PRIMARY KEY, hora INTEGER NOT NULL,
  data_id INTEGER NOT NULL REFERENCES dim_data, setor_id INTEGER NOT NULL REFERENCES dim_setor,
  estado_id INTEGER NOT NULL REFERENCES dim_estado,
  vento_ms REAL, potencia_kw REAL, energia_mwh REAL, esperada_mwh REAL);
"""


def build(d, path=DB):
    path.parent.mkdir(exist_ok=True)
    path.unlink(missing_ok=True)
    con = sqlite3.connect(path)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)
    days = d["instante"].dt.normalize().drop_duplicates()
    con.executemany("INSERT INTO dim_data VALUES (?,?,?,?)",
                    [(int(x.strftime("%Y%m%d")), x.date().isoformat(), x.month, x.day) for x in days])
    con.executemany("INSERT INTO dim_setor VALUES (?,?,?)", [(i, 30 * i, 30 * i + 30) for i in range(12)])
    con.executemany("INSERT INTO dim_estado VALUES (?,?)", list(enumerate(dados.STATES)))
    rows = zip(d["instante"].dt.strftime("%Y-%m-%d %H:%M"), d["instante"].dt.hour.tolist(),
               d["instante"].dt.strftime("%Y%m%d").astype(int).tolist(),
               (d["direcao_graus"] % 360 // 30).astype(int).tolist(),
               d["estado"].map(dados.STATES.index).tolist(), d["vento_ms"].tolist(),
               d["potencia_kw"].tolist(), d["energia_mwh"].tolist(), d["esperada_mwh"].tolist())
    con.executemany("INSERT INTO fato_medicao VALUES (?,?,?,?,?,?,?,?,?)", rows)
    con.commit()
    return con
