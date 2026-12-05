import { BrowserRouter, Route, Routes } from 'react-router'
import { ComponentsPage } from './pages/ComponentsPage'
import { LoginPage } from './pages/LoginPage'

// Which page to show for which address in the browser.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/components" element={<ComponentsPage />} />
      </Routes>
    </BrowserRouter>
  )
}
