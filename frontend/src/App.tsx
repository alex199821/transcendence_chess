import { BrowserRouter, Route, Routes } from 'react-router'
import { ComponentsPage } from './pages/ComponentsPage'
import { LobbyPage } from './pages/LobbyPage'
import { LoginPage } from './pages/LoginPage'
import Board from './components/Board'
import { START_FEN } from './chess/fen'

// Which page to show for which address in the browser.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/lobby" element={<LobbyPage />} />
        <Route path="/components" element={<ComponentsPage />} />
      </Routes>
    </BrowserRouter>
  )
}
