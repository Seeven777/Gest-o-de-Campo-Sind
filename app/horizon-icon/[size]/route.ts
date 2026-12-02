import {ImageResponse} from 'next/og';
import {createElement as h} from 'react';
// Public artwork only; no session, database or user data is involved.
export async function GET(_req:Request,{params}:{params:Promise<{size:string}>}){
 const {size}=await params;
 if(!['180','192','512'].includes(size))return new Response('Ícone indisponível.',{status:404});
 const n=Number(size);
 const mark=h('svg',{width:n*.7,height:n*.7,viewBox:'0 0 64 64',fill:'none'},
  h('path',{d:'M32 14L47 20V31C47 41 41 47 32 51C23 47 17 41 17 31V20L32 14Z',fill:'#FFF5E9'}),
  h('ellipse',{cx:32,cy:36,rx:9,ry:7,fill:'#F36A21'}),
  ...[[23,27],[30,23],[38,24],[43,29]].map(([cx,cy])=>h('circle',{key:cx,cx,cy,r:3,fill:'#F36A21'})));
 return new ImageResponse(h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',width:'100%',height:'100%',background:'#F36A21'}},mark),{width:n,height:n,headers:{'Cache-Control':'public, max-age=86400'}});
}
