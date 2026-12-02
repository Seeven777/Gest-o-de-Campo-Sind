export type SearchableArea={label:string;href:string};
const aliases:Record<string,string>={
 '/dashboard':'inicio painel central visão geral','/agente':'inicio dia jornada percurso','/rotas':'roteirizar percurso trajeto planejamento','/visitas':'visita fotografia fachada historico','/validacoes':'supervisao conferencia aprovar visita','/empresas':'estabelecimento cnpj endereço','/cadastros':'cadastro sindical confirmar registro','/mapa':'territorio cobertura municipio cidade','/relatorios':'indicadores resultados produtividade','/equipes':'usuarios acessos permissoes pessoas','/reembolsos':'rh financeiro despesas pagamentos nota fiscal pix','/localizacoes':'gps localização equipe','/importacoes':'csv importar planilha empresas','/configuracoes':'conta perfil instalar aplicativo configuracao'
};
export function searchAreas<T extends SearchableArea>(items:readonly T[],query:string):T[]{
 const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const tokens=norm(query).trim().split(/\s+/).filter(Boolean);
 return items.filter(item=>tokens.every(t=>norm(item.label+' '+(aliases[item.href]||'')).includes(t)));
}
