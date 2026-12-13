import { renderToString } from 'react-dom/server';
import App, { type RicochetRoute } from './App';

export function renderPageHtml(route: RicochetRoute): string {
  return renderToString(<App initialRoute={route} />);
}
