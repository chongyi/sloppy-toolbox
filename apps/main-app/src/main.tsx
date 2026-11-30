import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@sloppy/ui-sdk/styles.css'
import './status.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
