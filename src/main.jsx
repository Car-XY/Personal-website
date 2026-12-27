import { createRoot } from 'react-dom/client';
import '@fontsource-variable/overpass';
import DriveStory from './DriveStory.jsx';
import './tokens.css';
import './drive.css';

createRoot(document.getElementById('root')).render(<DriveStory />);
