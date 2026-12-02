import {createRoot} from 'react-dom/client';
import '@fontsource-variable/inter';
import '../app/globals.css';
import App from '../app/page';

createRoot(document.getElementById('root')!).render(<App/>);
