import { render } from 'preact';
import './styles/tokens.css';
import './styles/base.css';
import './styles/rich-text.css';
import './styles/rows.css';
import { App } from './app/App.jsx';

render(<App />, document.getElementById('app'));
