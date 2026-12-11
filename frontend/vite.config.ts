import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

// The backend (nginx + FastAPI) runs in Docker. `npm run dev` forwards /api, /socket.io and
// uploaded profile pictures to it. The default picture comes from public/avatars/default.jpg.
const backend = 'https://localhost:8443'

export default defineConfig({
  plugins: [react(), tailwindcss(), svgr()],
  server: {
    proxy: {
      '/api': { target: backend, secure: false, changeOrigin: true },
      '^/avatars/(?!default\\.jpg$)': { target: backend, secure: false, changeOrigin: true },
      '/socket.io': {
        target: backend,
        secure: false, // our certificate is self-signed
        changeOrigin: true,
        ws: true,
        // The socket server only accepts the Origin https://localhost:8443.
        // The browser sends http://localhost:5173, so replace it.
        configure: (proxy) => {
          proxy.on('proxyReq', (req) => req.setHeader('origin', backend))
          proxy.on('proxyReqWs', (req) => req.setHeader('origin', backend))
        },
      },
    },
  },
})
