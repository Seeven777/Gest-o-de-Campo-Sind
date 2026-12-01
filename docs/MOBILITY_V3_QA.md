# Mobility v3 — QA

Direção aprovada: aplicativos premium de mobilidade, superfícies claras em tons quentes, mapa escuro, tipografia hierárquica, ações laranja e navegação com controles grandes.

- Início do agente reconstruído: agenda real, progresso, pontos geolocalizados da rota (sem inventar trajeto viário), próxima empresa e atalhos. Mapa não disponível quando faltam coordenadas.
- Jornada: cartografia escura preservando atribuição e camadas, folha de ações responsiva, registro de visitas e descoberta de empresas.
- Portal administrativo e login: componentes com uma linguagem visual comum; permissões e endpoints preservados.
- Não há novos serviços externos, mudanças de schema ou dependências.
- Validar dispositivos 360/390/768/1024/1440px; GPS e Waze estacionado, teclado, leitor de tela, contraste, estados vazios e falhas de rede; perfis admin/supervisor/agent/cadastro/rh.
- QA apenas. Não promover antes da validação autenticada, da migração 010 em produção autorizada e do plano de retorno.
