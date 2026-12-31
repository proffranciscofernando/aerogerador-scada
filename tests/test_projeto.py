import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).parents[1]))
import analise  # noqa: E402
import banco  # noqa: E402
import dados  # noqa: E402
import modelo  # noqa: E402
import pagina  # noqa: E402


class Projeto(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = dados.load()

    def test_dates_are_day_first_and_unique(self):
        self.assertTrue(self.d["instante"].is_unique)
        self.assertEqual(set(self.d["instante"].dt.year), {2018})
        january = self.d.loc[self.d["instante"].dt.month == 1, "potencia_kw"].mean()
        self.assertAlmostEqual(january, 1323.2, places=1)  # month-first parsing gives 1469.5

    def test_every_record_has_one_state_and_losses_add_up(self):
        self.assertEqual(len(self.d), 50530)
        self.assertEqual(set(self.d["estado"]), set(dados.STATES))
        gap = self.d["esperada_mwh"].sum() - self.d["energia_mwh"].sum()
        self.assertAlmostEqual(self.d.groupby("estado")["perda_mwh"].sum().sum(), gap, places=6)

    def test_state_rules(self):
        got = dados.state(pd.Series([5, 0, -1, 79, 80, 120]), pd.Series([0, 100, 100, 100, 100, 100]))
        self.assertEqual(list(got), ["sem_vento", "parada_com_vento", "parada_com_vento",
                                     "abaixo_da_curva", "perto_da_curva", "perto_da_curva"])

    def test_energy_is_power_times_ten_minutes(self):
        self.assertAlmostEqual(self.d["energia_mwh"].sum(), self.d["potencia_kw"].sum() / 6000, places=6)

    def test_database_matches_dataframe(self):
        with tempfile.TemporaryDirectory() as tmp:
            con = banco.build(self.d, Path(tmp) / "t.sqlite")
            r = {k: analise.run(con, q) for k, q in analise.queries().items()}
            self.assertEqual(con.execute("PRAGMA foreign_key_check").fetchall(), [])
            con.close()
        for k in ("total", "por_mes", "por_setor"):
            self.assertAlmostEqual(sum(x["energia"] for x in r[k]), self.d["energia_mwh"].sum(), places=4)
        self.assertEqual(sum(x["n"] for x in r["por_estado"]), len(self.d))

    def test_a_data_gap_ends_a_stop(self):
        t = pd.to_datetime(["2018-01-01 00:00", "2018-01-01 00:10", "2018-01-01 00:40"])
        s = analise.stops(pd.DataFrame({"instante": t, "estado": "parada_com_vento", "perda_mwh": 1.0}))
        self.assertEqual(sorted(s["registros"]), [1, 2])

    def test_coursework_filter_reproduces_the_published_counts(self):
        f = modelo.coursework_filter(self.d)
        self.assertEqual((len(f), int(f.duplicated("instante").sum())), (38839, 849))

    def test_packed_records_keep_totals_states_and_gaps(self):
        p, _, e, g, s = np.frombuffer(pagina.pack(self.d), dtype="<u2").reshape(5, -1).astype(float)
        ok = s != pagina.MISSING
        self.assertEqual((len(s), int(ok.sum())), (52560, len(self.d)))
        self.assertAlmostEqual((p[ok] / 10 - 10).sum() / 6000, self.d["energia_mwh"].sum(), places=1)
        self.assertAlmostEqual((e[ok] / 10).sum() / 6000, self.d["esperada_mwh"].sum(), places=1)
        sectors = np.bincount((g[ok] / 10 % 360 // 30).astype(int), minlength=12)
        self.assertEqual(sectors.tolist(), np.bincount((self.d["direcao_graus"] % 360 // 30).astype(int), minlength=12).tolist())
        self.assertEqual(int((s == 1).sum()), int((self.d["estado"] == "parada_com_vento").sum()))


if __name__ == "__main__":
    unittest.main()
