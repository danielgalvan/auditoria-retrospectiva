CREATE OR REPLACE VIEW interface_aud_item_situacao_v AS
SELECT item.*,
       GREATEST(0, item.qt_pendente_base) qt_item_pendente,
       CASE WHEN item.qt_pendente_base <= 0 THEN 'S' ELSE 'N' END ie_item_analisado
  FROM (
      SELECT a.*,
             CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN 0
                  ELSE NVL(a.qt_apresentada, 0)
             END qt_pendente_base
        FROM w_pls_analise_item a
  ) item;
