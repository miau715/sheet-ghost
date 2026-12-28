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
import { startAnalytics } from './lib/analytics.js';

startAppearance();
startAnalytics();

// Files dropped outside a drop target (the compose form) would make the browser open them in
// place of the app, losing what was being written. Drop targets handle their drops first.
const hasFiles = (e) => e.dataTransfer?.types?.includes('Files');
for (const type of ['dragover', 'drop']) {
  window.addEventListener(type, (e) => {
    if (!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'none';
  });
}

render(<App />, document.getElementById('app'));
