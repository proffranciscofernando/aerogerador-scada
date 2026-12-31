"""Gather the published results into docs/dados.json. Computes nothing new."""
import json

import dados


def main():
    read = lambda n: json.loads((dados.ROOT / "resultados" / n).read_text(encoding="utf-8"))
    out = {"analise": read("analise.json"), "modelo": read("modelo.json")}
    (dados.ROOT / "docs").mkdir(exist_ok=True)
    (dados.ROOT / "docs" / "dados.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
