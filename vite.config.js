import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
export default defineConfig({
 plugins:[laravel({input:['resources/css/app.css','resources/css/pages.css','resources/css/developer.css','resources/css/subatlas.css','resources/css/atlas-map.css','resources/js/app.js','resources/js/lab.tsx'],refresh:true}),react()],
 build:{rollupOptions:{output:{manualChunks:{three:['three']}}}}
});
