import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest{
 return {id:'/',name:'Horizon — SindPetshop-SP',short_name:'Horizon',description:'Gestão de campo e território do SindPetshop-SP',lang:'pt-BR',start_url:'/',scope:'/',display:'standalone',background_color:'#F7F5F2',theme_color:'#F36A21',icons:[{src:'/horizon-icon/192',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/horizon-icon/512',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/horizon-icon/512',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
}
