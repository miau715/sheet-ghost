import { render } from 'preact';
import './styles/tokens.css';
import './styles/appearance/palette.css';
import './styles/appearance/accent.css';
import './styles/appearance/contrast.css';
import './styles/appearance/shape.css';
import './styles/appearance/font.css';
import './styles/appearance/size.css';
import './styles/base.css';
import './styles/rich-text.css';
import './styles/rows.css';
import { App } from './app/App.jsx';
import { startAppearance } from './store/appearance.js';

startAppearance();

render(<App />, document.getElementById('app'));
