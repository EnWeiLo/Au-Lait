import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { ROOT } from '@/config';
import { queryClient } from '@/lib/queryClient';
import { routes } from '@/routes';
import '@/assets/fonts/faces.css';
import '@/styles/global.css';
import '@/aulait/aulait.css';
import { Opening } from '@/aulait/Opening';
import { startSleepAfter } from '@/aulait/sleepAfter';

startSleepAfter();
const router = createBrowserRouter(routes, { basename: ROOT });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Opening />
    </QueryClientProvider>
  </StrictMode>,
);
