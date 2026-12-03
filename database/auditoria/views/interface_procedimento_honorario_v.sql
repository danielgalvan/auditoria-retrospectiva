/* Procedimentos pertencentes ao grupo de receita configurado para honorários. */
CREATE OR REPLACE VIEW interface_procedimento_honorario_v AS
SELECT procedimento.cd_procedimento
  FROM procedimento
 WHERE procedimento.nr_seq_grupo_rec = (
       SELECT TO_NUMBER(configuracao.vl_configuracao)
         FROM interface_configuracao configuracao
        WHERE configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
 );
/
