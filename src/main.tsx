import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { useNetworkStore } from '@/store/networkStore'
import { startAutosave } from '@/storage/autosave'
import { registerServiceWorker } from '@/pwa/registerServiceWorker'

registerServiceWorker()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

void useNetworkStore
  .getState()
  .initPersistence()
  .then(() => {
    startAutosave(useNetworkStore, {
      save: (s) => {
        void s.saveCurrentProject()
      },
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void useNetworkStore.getState().saveCurrentProject()
    })
  })
