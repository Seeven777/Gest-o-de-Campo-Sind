import type {Metadata,Viewport} from 'next';
import {MotionRuntime} from '@/components/motion-runtime';
import './globals.css';
import './auth.css';
import './dock.css';
import './operations-simplified.css';
import './studio-unified.css';
import './workspace-v2.css';
import './mobility-v3.css';
import './horizon.css';
import './horizon-motion.css';
import './horizon-glass.css';
export const metadata:Metadata={title:'SindPetshop-SP | Campo & Território',description:'Inteligência territorial e operação de campo do SindPetshop-SP',manifest:'/manifest.webmanifest',icons:{icon:[{url:'/horizon-icon/192',sizes:'192x192',type:'image/png'},{url:'/horizon-icon/512',sizes:'512x512',type:'image/png'}],apple:[{url:'/horizon-icon/180',sizes:'180x180',type:'image/png'}]},appleWebApp:{capable:true,statusBarStyle:'default',title:'Horizon'}};
export const viewport:Viewport={themeColor:'#F36A21'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body><MotionRuntime/>{children}</body></html>}
