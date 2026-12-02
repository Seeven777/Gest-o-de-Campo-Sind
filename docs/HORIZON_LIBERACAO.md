# Horizon — liberação operacional

1. QA: login com os cinco perfis; teste em celular e tablet com GPS real e Waze; visita completa, foto e número exato de trabalhadores; empresa descoberta sem CNPJ; validação, conferência sindical manual; reembolso e comprovante. Validar permissões cruzadas e retorno após falha de rede.
2. Configurar Blob privado exclusivo do QA e chave ORS autorizada (sem copiar segredos de produção); autorizar apenas domínio QA. Verificar quotas e cron de limpeza; testar imagem real não sensível, leitura autorizada e exclusão. Diagnóstico de configuração não comprova conectividade.
3. Antes de promover: conferir o commit e branch de produção, criar backup Neon, validar migrações 008/009/010, aplicar 010 com autorização de produção, verificar contagens, restrições e índices. Revisar as rotas sem coordenadas, sem inventar posições. Preparar deployment de produção com versão testada e plano de retorno; nunca promover preview sintético.
4. Piloto com equipe pequena, supervisão de erros e despesas. Somente após aceite, distribuir domínio oficial à equipe. Não usar QA para registros oficiais.


## Política de economia de deployments
- Agrupar correções por ciclo de homologação em um único commit revisado no QA. Não solicitar redeploy manual se o push já gerar build; só repetir quando houver mudança de variáveis ou falha verificável.
- Conferir CI e commit ativo na Vercel. Build READY não substitui teste de negócio; se a CI falhar, não promover.
- Testes Chromium incluem recuperação de rascunho após refresh e transições sintéticas de RH (conferir/aprovar, registrar pagamento, mostrar histórico). Eles interceptam a API e não executam pagamento, não alteram dados reais e não substituem a confirmação em QA autenticado.
- Rascunho: somente sessionStorage por agente/rota/visita, validade de 8 h, limpa no envio/logout; não é funcionamento offline integral.
- Produção: verificar backup recuperável e autorização específica antes da migração 010; preparar build com variáveis de produção, sem atribuir domínio; homologar o candidato e promover sem reconstrução apenas após aceite. Registrar deployment anterior para rollback. Não importar registros do QA para produção.

- A branch `feat/campo-ux-v2-20261201` tem deploy automático desativado no `vercel.json` (`git.deploymentEnabled`). A CI continua em cada push; solicitar deployment manual de Preview com o SHA aprovado somente quando o código funcional ou configuração de execução mudar. Não alterar a regra de produção. Correções exclusivas de testes não exigem novo build na Vercel. Registrar o SHA do runtime e o SHA da CI separadamente quando diferirem apenas em testes/documentação/configuração de deploy.

## Preparação pré-piloto
- Manifesto e ícones locais habilitam a adição à tela inicial em navegadores compatíveis. Não há service worker de cache, sincronização em segundo plano ou operação offline integral; evitar cache de dados operacionais e fotos privadas.
- Configurações apresenta orientações de instalação e teste local de disponibilidade de recursos do dispositivo, sem solicitar permissões nem transmitir GPS.
- Busca rápida (Ctrl/Cmd+K) lista somente as áreas do perfil; não é pesquisa global de registros. O aviso de rede usa o estado informado pelo navegador, não certifica conexão com o servidor.
- CI mantém simulações de perda de rede e recuperação de rascunho; implantação de QA continua manual após aprovação do lote.

- Recuperação de fotografia: JPEG temporário somente na memória da tela e vinculado à visita. Reenvio manual após falha ou timeout; sem cache persistente, fila em background ou alegação de envio sem confirmação do servidor. Repetição de chegada recupera o estado real de evidência.

- Central de operações: alertas agregados no servidor (endereços, GPS recente, visitas abertas >2h, validação e CNPJ), e produtividade diária de visitas finalizadas, com soma de trabalhadores informados por visita. GPS ausente não prova ausência do agente. Nenhuma notificação externa/push, avaliação automática ou ranking; a central atualiza a cada 30s quando visível. Falhas ocultam marcadores anteriores e sinalizam dados desatualizados.

- Economia e integridade de localização: ping somente com fix GPS de até 30 segundos, sem fila paralela e sem envio offline. Timeout de 35s nas mutações JSON; repetir operações idempotentes apenas após conferir a resposta. Central agenda próxima consulta após terminar a atual: 30s com atividade, 60s sem atividade, 60–120s após falhas, suspensa fora da aba visível/sem rede. Retorno de conexão dispara nova consulta. Não é uma medição de economia em produção.

- Mapa do motorista: câmera local em modo navegação, zoom por precisão/velocidade/distância da próxima manobra; visão geral sob demanda e retorno explícito. Trajeto restante destacado apenas quando GPS corresponde à geometria; sem manobra inventada. Base clara e layout de retrato com mapa separado dos controles. Validar em dispositivo real parado; Waze permanece alternativa.

- Integridade pré-piloto: registro de paradas usa transação serializada por agente/rota, com chave idempotente; pings de GPS rejeitam timestamp ausente, antigo (>45 s) ou futuro (>5 s), revalidam vínculo e perfil no update. Nenhum índice/migração adicional. A hora do dispositivo é informada pelo cliente; a validação não certifica coordenadas.

- Acabamento visual: contraste explícito do menu Mais, alvos de toque de 44px, campos de 16px em dispositivos de toque, ajustes de espaçamento/central em tablet, estado acessível da navegação lateral. Smoke adiciona recortes de tablet 820×1180 e 1180×820 nos fluxos prioritários e verifica contraste do menu. Nenhuma regra de negócio ou banco alterados.

- Revisão de UX após teste do usuário: mapa integral em todos os formatos e painel flutuante em três níveis (compacto, detalhes e ações). Botão/gesto na alça; compacta automaticamente em movimento. Chegada e avisos permanecem visíveis; Waze/GPS/demais ações sob demanda; visão geral fecha detalhes e oferece retorno direto à navegação. Sem alteração das regras de negócio.

- Chegada: mantém a exigência de GPS suficientemente preciso na interface e distingue falhas de localização de registro; retorna à confirmação para tentativa novamente. Smoke percorre chegada com erro transitório e retry, fotografia simulada com erro/reenvio e envio da visita, usando exclusivamente fixtures e GPS simulado. Não constitui teste real de dispositivo, banco ou Blob.

- Simulação de chegada QA: capacidade calculada no servidor apenas no Preview da branch de homologação e quando DATABASE_URL aponta ao endpoint exato do Neon QA. Agente autenticado e rota atribuída obrigatórios. Não cria GPS artificial: checkin_position e accuracy_m nulos; auditoria inclui simulated e visit_id, e notas finais recebem [SIMULAÇÃO QA]. Foto e respostas passam pelos endpoints normais de QA; alteram o progresso da rota QA. Produção não permite simulação. Smoke mantém fluxo GPS simulado em celular/desktop e testa opção QA em tablets. Não exige migração.

- Preferência visual confirmada pelo usuário após testar o Map First e a simulação QA: restaurado fundo escuro apenas no mapa da jornada, rota laranja e GPS com cores originais, controles/painel mantidos. Filtro de raster reaproveita tiles atuais (sem novo provedor, sem nova API ou aumento de requisições). Ajuste de contraste para legibilidade; verificar ruas e nomes no dispositivo real. Teste de navegador verifica estilo calculado em quatro viewports; não mede contraste cartográfico real.

- Encerramento das ferramentas temporárias: modo simulação removido de todos os ambientes, API rejeita pedidos antigos com HTTP 403. Histórico de registros QA preservado e identificado; nenhum dado excluído. Testes de navegador mantêm GPS e APIs sintéticos, sem caminhos especiais na aplicação.

- Auditoria MVP lote 1: relatórios exportam costs com decimal brasileiro, escape CSV contra fórmulas e mensagens de erro sem navegar para JSON; totais deixam de exibir zero após erro e limite de 100 campanhas explícito. Cadastro copia CNPJ alfanumérico, visitas distinguem falha de lista vazia e exibem apenas rotas publicadas/em andamento, agenda limita consulta a 15s. Sem alteração de permissões ou dados.

- Removidos os botões e endpoints temporários de teste ativo de roteirização e armazenamento de fotos. Configurações preserva a consulta passiva administrativa de estrutura e formato de credenciais, além das pendências operacionais. Testes automatizados passam a exigir ausência desses endpoints e preservação dos serviços normais.

- Auditoria MVP lote 2: supervisão lista apenas pendências, em ordem de envio mais antiga, com total separado; decisões bloqueiam clique duplicado, auditam na mesma operação SQL, e a solicitação de ajuste reabre rota concluída como publicada, sem iniciar uma segunda jornada. Falha de limpeza não invalida decisão já registrada. RH distingue erro de fila, perfil e histórico, permite nova consulta e evita falso vazio. Planejamento elimina resultados antigos após falha e limita tempo de consultas. Teste da exportação atualizado para download com tratamento de resposta.

- Auditoria MVP lote 3: Empresas distingue falha de busca de lista vazia, permite repetir consulta e trata caracteres de busca literalmente. Importação limpa o arquivo anterior antes da leitura, bloqueia CSV com erros e envios simultâneos e informa lotes já confirmados. Sessão invalida perfil anterior em falha; central e sessão limitam consultas a 15s. Sem alterações de banco ou permissões.

- Auditoria MVP lote 4: aprovação/recusa e auditoria são atômicas; pedido pendente não sobrescreve perfil ativo ou administrativo. Equipes bloqueia ações simultâneas e mostra falha de consulta separada de fila vazia. Login distingue perfil não autorizado de falha de infraestrutura; recuperação, consulta de aprovação e logout bloqueiam duplicidade e tratam erros. Sem alteração de contas, permissões ou banco de produção; homologar e-mail real e SQL de acesso antes de publicar.

- Auditoria MVP lote 5: GPS dedicado consulta a cada 15s com agentes e 60s ocioso, recua em falhas, pausa em aba oculta/offline e expira posições localmente. Central consulta detalhes selecionados por mudança de progresso ou janela de dois minutos, com atualização manual e timeout. Indicadores reutilizam o cargo retornado pela própria API, sem segunda consulta de perfil. Sem cache compartilhado de identidade ou GPS, sem alterações de esquema. Validar CI e comportamento em dispositivo antes de publicar.

- Correção pós-homologação: Identificar CNPJ em Empresas abria painel acima da lista, potencialmente fora da tela. Substituído por diálogo nativo com foco, cancelamento, validação local, bloqueio de envio concorrente, timeout, mensagem de duplicidade e retorno confirmado na linha. Smoke de navegador cobre abertura, Escape, inválido, duplicidade e sucesso em fixture; não grava dados reais. Recuperação por e-mail ainda pendente de homologação.

- Revisão complementar: mapa de cobertura distingue falha de ausência real, limpa listas durante mudança de cidade/período, permite repetir consultas, preserva mapa sem migração de cadastro usando join condicional e normaliza página inteira. Agenda do agente trata erro da prévia e logout confirmado. Perfil apresenta recuperação de consulta. CI e homologação real ainda obrigatórias; nenhuma alteração de dados.

- Revisão complementar de manutenção: limpeza administrativa invalida consulta antiga, impede exclusões concorrentes, mantém confirmação explícita e diferencia erro de lista vazia; pendências de endereços têm timeout e bloqueio quando consulta indisponível. Equipes não exibe mais link antigo ou exemplo de conta de QA na operação. Nenhuma exclusão executada.
