import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import { Providers } from './app/providers'
import OfflineBanner from './shared/pwa/OfflineBanner'
import { registerServiceWorker } from './shared/pwa/registerServiceWorker'
import './styles/globals.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Providers>
      <RouterProvider router={router} />
      <OfflineBanner />
    </Providers>
  </React.StrictMode>
)

registerServiceWorker()
