import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-ext-400.css'
import '@fontsource/ibm-plex-sans/latin-ext-500.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './styles.css'
import { App } from './app/App'
import { Boundary } from './app/Fatal'
import { starteComics } from './services/offline'
import { boot } from './services/store'
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <App />
  </Boundary>,
)
void boot()
starteComics()
