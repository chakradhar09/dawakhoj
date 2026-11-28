import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// allowedHosts: true so the phone can reach the dev server through a cloudflared tunnel
export default defineConfig({ plugins: [react(), tailwindcss()], server: { allowedHosts: true } });
