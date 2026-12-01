# Modo Roteirizador — UX v2, trabalhadores e descoberta em campo

Base: main `bdffc94ee2b8b1720f6fe43dcc62933bbe2b0d2a`. Esta entrega é local; não foi publicada.

## Experiência

- Desktop: navegação lateral recolhível por perfil, sem dock redundante; cabeçalho compacto.
- Mobile/tablet: dock inferior, atalhos contextuais e menu Mais; jornada de navegação continua imersiva.
- Superfícies, campos, estados, cartões e painel administrativo padronizados; menos sombras, gradientes, banners grandes e elementos repetidos. Acessibilidade por foco visível, controles de toque e redução de movimento.
- Agente: atalhos no Meu dia para visitas e despesas; nova ação na folha de navegação, sem retirar Cheguei/Waze.

## Quantidade de trabalhadores

A quinta etapa da jornada registra o total de trabalhadores da empresa. Inteiro de 0 a 100000 ou opção explícita Não foi possível confirmar (NULL). A ausência de resposta não é aceita. Visitas anteriores ficam NULL. Número disponível no histórico e na validação. Não é uma contagem de trabalhadores associados nem uma estimativa oficial da categoria.

## Empresa encontrada durante o percurso

Agente responsável de uma rota em andamento registra nome observado, rua, número, município, bairro opcional e CNPJ opcional. A empresa é incorporada ao percurso e segue a visita normal, incluindo GPS/foto/perguntas e supervisão. Não é confirmação sindical. A nova parada entra na sequência administrativa ao final e o mapa recalcula a ordem de navegação; não força visita imediata. Mantido o limite preexistente de 49 empresas.

CNPJ existente é reaproveitado, sem reescrever dados cadastrais. Sem CNPJ, cria-se registro provisório com chave de nome + endereço normalizada e única. A central (admin/supervisor) pode identificar o CNPJ na tela Empresas; conflitos com CNPJ já existente são bloqueados e exigem revisão manual (não há função de mesclar registros nesta versão). Chave não identifica variações de nome/endereço nem compara toda a base importada; a supervisão deve conferir duplicidades potenciais. Cadastros sem CNPJ não entram na fila de confirmação sindical. O CNPJ numérico segue a validação existente no projeto.

Operações transacionais e auditoria; inclusão e finalização de visita compartilham bloqueio da rota. Transação serializável para incluir parada. Aplicativo não deve ser usado enquanto o veículo estiver em movimento; bloqueio na UI quando GPS detecta movimento é auxiliar, não prova de que veículo esteja parado.

## Ordem de implantação (QA primeiro)

1. Criar branch de desenvolvimento e preview somente após verificar isolamento do Neon, Neon Auth e Blob, sem utilizar dados reais.
2. Aplicar `neon/010_campo_trabalhadores.sql` no Neon QA. A migração é aditiva para os campos e flexibiliza CNPJ somente para registros de descoberta com chave. Não aplicar em produção antes da aprovação. A ausência da migração impede as novas consultas/gravações.
3. `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test:cadastro`, `npm run build`.
4. Homologar em 360/390, 768/1024, 1440 px; foco/teclado, legibilidade, menus por perfil; jornada em tablet estacionado com câmera/GPS/Waze.
5. Verificar no Neon QA: contagens 0, 8, desconhecida, ausente, negativa e decimal; histórico antigo NULL; validação após visita.
6. Verificar descoberta com CNPJ novo, CNPJ existente, sem CNPJ, repetição com nome/endereço equivalente, outra rota, rota concluída, limite 49, CNPJ conflitante, duas inclusões simultâneas, concorrência com última visita, GPS e geocodificação indisponíveis, falha de rede após gravação, refresh e cache. Verificar identificação restrita à central e exclusão dos provisórios do Cadastro. Sem mesclagem automática.
7. Só após homologação, aplicar migração em produção e publicar a versão revisada. Não reverter a nulabilidade se já existirem registros sem CNPJ; rollback exige plano de dados.

## Validação desta entrega

Suíte local Node 22 e análise sintática TypeScript/TSX. Instalação npm indisponível no ambiente devido a DNS (EAI_AGAIN). Build, lint completo, typecheck com dependências, migração e testes integrados com PostgreSQL/Neon e navegador não realizados. Nenhuma alteração remota.
