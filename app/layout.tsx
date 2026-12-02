import type {Metadata} from 'next';
import '@fontsource-variable/inter';
import './globals.css';
export const metadata:Metadata={title:'DocuCheck — проверка документов',description:'Сверяйте деловые документы перед оплатой.'};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="ru"><body>{children}</body></html>;
}
