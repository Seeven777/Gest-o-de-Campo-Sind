type Role='admin'|'supervisor'|'agent'|'cadastro'|'rh';
const homes:Record<Role,string>={admin:'/dashboard',supervisor:'/dashboard',agent:'/agente',cadastro:'/cadastros',rh:'/reembolsos'};
const roots:Record<Role,string[]>={admin:['/dashboard','/empresas','/campanhas','/cadastros','/rotas','/visitas','/validacoes','/reembolsos','/mapa','/localizacoes','/equipes','/relatorios','/importacoes','/configuracoes','/limpeza'],supervisor:['/dashboard','/empresas','/campanhas','/rotas','/visitas','/validacoes','/mapa','/localizacoes','/relatorios','/importacoes','/configuracoes'],agent:['/agente','/rotas','/campo','/visitas','/reembolsos','/relatorios','/configuracoes'],cadastro:['/cadastros','/configuracoes'],rh:['/reembolsos','/configuracoes']};
export const homeForRole=(role:Role)=>homes[role]||'/login';
export function canOpenWorkspace(role:Role,path:string){return (roots[role]||[]).some(root=>path===root||path.startsWith(root+'/'));}
