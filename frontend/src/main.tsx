import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import './i18n' // must load before the first t('…')

import '@fontsource/pixelify-sans/500.css'
import '@fontsource/pixelify-sans/600.css'
import '@fontsource/silkscreen/700.css'
import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Shows nothing for the moment a non-English translation file is downloading. */}
    <Suspense fallback={null}>
      <App />
    </Suspense>
  </StrictMode>,
)
