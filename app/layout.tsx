import type {Metadata} from 'next';
import '@fontsource-variable/inter';
import './globals.css';
export const metadata:Metadata={title:'DocuCheck — Document verification',description:'Cross-check business documents before approving payments.'};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
