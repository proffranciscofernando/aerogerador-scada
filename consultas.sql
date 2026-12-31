-- name: total
SELECT COUNT(*) AS n, SUM(energia_mwh) AS energia, SUM(esperada_mwh) AS esperada FROM fato_medicao;
-- name: por_mes
SELECT d.mes, COUNT(*) AS n, SUM(f.energia_mwh) AS energia, SUM(f.esperada_mwh) AS esperada,
       SUM(CASE WHEN e.estado = 'parada_com_vento' THEN f.esperada_mwh - f.energia_mwh ELSE 0 END) AS perda_parada,
       SUM(CASE WHEN e.estado = 'abaixo_da_curva' THEN f.esperada_mwh - f.energia_mwh ELSE 0 END) AS perda_abaixo,
       SUM(CASE WHEN e.estado IN ('perto_da_curva', 'sem_vento') THEN f.esperada_mwh - f.energia_mwh ELSE 0 END) AS perda_outras
FROM fato_medicao f JOIN dim_data d USING (data_id) JOIN dim_estado e USING (estado_id)
GROUP BY d.mes ORDER BY d.mes;
-- name: por_estado
SELECT e.estado, COUNT(*) AS n, SUM(f.esperada_mwh - f.energia_mwh) AS perda
FROM fato_medicao f JOIN dim_estado e USING (estado_id) GROUP BY e.estado_id ORDER BY e.estado_id;
-- name: por_setor
SELECT s.inicio_graus, s.fim_graus, COUNT(*) AS n, AVG(f.vento_ms) AS vento_medio,
       SUM(f.energia_mwh) AS energia, SUM(f.energia_mwh) / SUM(f.esperada_mwh) AS razao
FROM fato_medicao f JOIN dim_setor s USING (setor_id) GROUP BY s.setor_id ORDER BY s.setor_id;
-- name: por_hora
SELECT hora, AVG(potencia_kw) AS potencia_media FROM fato_medicao GROUP BY hora ORDER BY hora;
