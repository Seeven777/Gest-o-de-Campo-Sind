/** Official HeiGIT endpoints; old host retired 2026-11-24. */
export const HEIGIT_ENDPOINTS={
 directions:'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson',
 geocode:'https://api.heigit.org/pelias/v1/search',
 optimization:'https://api.heigit.org/vroom/v0',
} as const;
export function routingFailure(status:number){
 if(status===401||status===403)return 'O provedor recusou a credencial ou o acesso ao serviço.';
 if(status===429)return 'O limite de consultas do serviço foi atingido. Tente novamente mais tarde.';
 if(status===410)return 'O endereço do serviço foi desativado. Avise a administração.';
 if(status===400||status===404||status===422)return 'O provedor não conseguiu calcular um caminho para os pontos informados.';
 return 'O serviço de rotas está temporariamente indisponível.';
}
