import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { GameViewportFrame } from './components/GameViewportFrame.tsx'

const isShowcaseMode =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('showcase') === 'monsters'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isShowcaseMode ? (
      <App />
    ) : (
      <GameViewportFrame>
        <App />
      </GameViewportFrame>
    )}
  </StrictMode>,
)
