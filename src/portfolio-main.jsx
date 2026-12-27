import { createRoot } from 'react-dom/client';
import '@fontsource-variable/overpass';
import Portfolio from './Portfolio.jsx';
import './tokens.css';
import './portfolio.css';

createRoot(document.getElementById('root')).render(<Portfolio />);
