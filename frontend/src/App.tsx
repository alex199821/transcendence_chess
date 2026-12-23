import { BrowserRouter, Route, Routes } from 'react-router'
import { LoggedInOnly } from './components/LoggedInOnly'
import { ComponentsPage } from './pages/ComponentsPage'
import { FindPlayersPage } from './pages/FindPlayersPage'
import { FriendsPage } from './pages/FriendsPage'
import { GamePage } from './pages/GamePage'
import { GamePageLocal } from './pages/GamePageLocal'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { LegalPage } from './pages/LegalPage'
import { LobbyPage } from './pages/LobbyPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProfilePage } from './pages/ProfilePage'
import { SettingsPage } from './pages/SettingsPage'
import { LoginPage } from './pages/LoginPage'
import { WatchPage } from './pages/WatchPage'

// Which page to show for which address in the browser.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route element={<LoggedInOnly />}>
          <Route path="/lobby" element={<LobbyPage />} />
          <Route path="/game" element={<GamePage />} />
          <Route path="/local-game" element={<GamePageLocal />} />
          <Route path="/watch/:gameId" element={<WatchPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/players" element={<FindPlayersPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/:id" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/privacy" element={<LegalPage document="privacy" />} />
        <Route path="/terms" element={<LegalPage document="terms" />} />
        <Route path="/components" element={<ComponentsPage />} />
        <Route path="*" element={<NotFoundPage />} /> {/* any other address */}
      </Routes>
    </BrowserRouter>
  )
}
