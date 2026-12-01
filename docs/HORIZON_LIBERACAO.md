# Horizon — liberação operacional

1. QA: login com os cinco perfis; teste em celular e tablet com GPS real e Waze; visita completa, foto e número exato de trabalhadores; empresa descoberta sem CNPJ; validação, conferência sindical manual; reembolso e comprovante. Validar permissões cruzadas e retorno após falha de rede.
2. Configurar Blob privado exclusivo do QA e chave ORS autorizada (sem copiar segredos de produção); autorizar apenas domínio QA. Verificar quotas e cron de limpeza; testar imagem real não sensível, leitura autorizada e exclusão. Diagnóstico de configuração não comprova conectividade.
3. Antes de promover: conferir o commit e branch de produção, criar backup Neon, validar migrações 008/009/010, aplicar 010 com autorização de produção, verificar contagens, restrições e índices. Revisar as rotas sem coordenadas, sem inventar posições. Preparar deployment de produção com versão testada e plano de retorno; nunca promover preview sintético.
4. Piloto com equipe pequena, supervisão de erros e despesas. Somente após aceite, distribuir domínio oficial à equipe. Não usar QA para registros oficiais.
