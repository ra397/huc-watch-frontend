import { defineConfig } from 'vite';

export default defineConfig({
    server: {
        proxy: {
            '/tiles': 'http://localhost:8000',
            '/huc-watch': 'http://localhost:8000',
            // hydroiowa.org sends no CORS headers, so the browser can't call it directly
            '/hydroiowa': {
                target: 'https://hydroiowa.org',
                changeOrigin: true,
                rewrite: path => path.replace(/^\/hydroiowa/, ''),
            },
        },
    },
});