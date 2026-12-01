# Horizon — primeira entrega de implementação

Escopo: central de comando, recuperação de endereços, formulário de visita unificado e interface de campo mais compacta.

- Central restrita a admin/supervisor, consultas somente leitura. GPS recente limitado a presença ativa e consentida (últimos 2 minutos). Atualização a cada 30 segundos somente com aba visível, com indicação de falha.
- Inspeção contextual da rota usa a API existente; lista e pontos reais, não inventa trajetos nem métricas. Rotas carregadas limitadas a 60. Busca local nessas rotas, não busca universal.
- Navegação por endereço é alternativa explícita, sem geometria ou distância fictícia. Check-in, consentimento e fotografia obrigatória mantidos. Endereços incompletos requerem correção da central.
- Perguntas de visita consolidadas após foto; contagem exata/desconhecida, observações e condições mantidas; envio idempotente.
- Nenhuma migração nova. QA depende da migração 010 já aplicada; produção não deve receber esta versão antes da homologação e migração autorizada.
- Pendências: validação visual/autenticada; melhoria de geocodificação com correspondência confirmada; CRM de cadastro, gestão financeira, busca universal, notificações, rascunhos e retomada após fechar a aba.
