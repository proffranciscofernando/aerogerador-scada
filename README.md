# Quanta energia um aerogerador deixou de gerar?

Análise de um ano de dados SCADA de uma turbina na Turquia (2018, medições a cada 10 minutos): energia perdida, paradas com vento e um modelo testado em meses futuros.

**Relatório visual:** https://proffranciscofernando.github.io/aerogerador-scada/

A aba [Explorar os dados](https://proffranciscofernando.github.io/aerogerador-scada/#explorar) recalcula tudo no navegador, com filtros de período, direção e velocidade do vento, e permite baixar a seleção em CSV.

## Resultados

- A turbina gerou **11,0 GWh**, 88% do que a curva do fabricante previa para o mesmo vento. A diferença é de 1.554 MWh.
- **30% da perda** veio de períodos com vento e turbina parada. Dez paradas somam 300 dos 462 MWh perdidos assim.
- A maior parada durou 44,5 horas, de 24 a 26 de janeiro, e custou 111 MWh.
- Treinado de janeiro a setembro e testado de outubro a dezembro, **o modelo perde para a curva do fabricante**: R² de 0,865 contra 0,891. Em testes mês a mês, de abril a dezembro, ele teve erro médio menor em 4 de 9 meses.

## Como rodar

```
pip install -r requirements.txt
python analise.py    # energia, perdas e paradas
python modelo.py     # testes do modelo
python pagina.py     # dados da página em docs/
python -m unittest discover -s tests
```

| Arquivo | O que faz |
|---|---|
| `dados.py` | Baixa o arquivo, confere o hash, lê as datas e dá um estado a cada registro |
| `banco.py`, `consultas.sql` | Esquema estrela em SQLite e as consultas da análise |
| `analise.py` | Energia por mês, direção e hora, e a lista de paradas |
| `modelo.py` | Compara a receita original com um teste no futuro |

## Decisões

- **Nenhum registro é apagado.** Cada um recebe um estado: sem vento, parada com vento, abaixo de 80% da curva ou perto da curva. O corte de 80% é uma escolha do autor e não muda a perda total.
- **Parada com vento** é potência zero ou negativa quando a curva prevê geração (a partir de 3 m/s).
- **Mês e dia ficam fora do modelo**, porque os meses de teste não aparecem no treino.
- O modelo usa parâmetros padrão e não foi ajustado depois do teste.

## Origem e correções

O projeto refaz três MVPs da pós-graduação em Ciência de Dados e Analytics da PUC-Rio: [análise de dados](https://github.com/proffranciscofernando/DataScience-PUCRio-MVP1), [machine learning](https://github.com/proffranciscofernando/DataScience-PUCRio-MVP2) e [banco de dados](https://github.com/proffranciscofernando/DataScience-PUCRio-MVP3). A revisão encontrou estes erros:

| MVP | Erro | Correção |
|---|---|---|
| 1 e 2 | Dia e mês trocados em 18.403 registros | Formato da data declarado e testado |
| 1, 2 e 3 | O filtro apagou 12.540 registros, inclusive as paradas, e duplicou 849 | Nenhum registro apagado |
| 2 | R² de 0,996 com filtro sobre a variável prevista e divisão aleatória | Teste nos três últimos meses, sem filtro |
| 3 | Soma de potência apresentada como energia ("64,9 GW") | Potência multiplicada pelo tempo |
| 3 | A conclusão trocou o pico e o vale do dia | Maior média às 20h, menor às 10h |

## Limites

- Os dados não dizem por que a turbina parou.
- A perda depende da curva do fabricante e do sensor de vento da própria turbina.
- Faltam 2.030 registros no ano, que não foram estimados.
- É uma só turbina, em um só ano.

Dados: [Wind Turbine SCADA Dataset](https://www.kaggle.com/datasets/berkerisen/wind-turbine-scada-dataset), Kaggle.
