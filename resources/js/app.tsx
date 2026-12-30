import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { Theme } from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';
import { ConfirmDialogProvider } from '@/components/confirm-dialog';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

// Dark only (issue #76): the dark class is set in app.blade.php
// before first paint and never toggled.
document.documentElement.classList.add('dark');

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <Theme appearance="dark" accentColor="crimson">
                <ConfirmDialogProvider>
                    <App {...props} />
                </ConfirmDialogProvider>
            </Theme>,
        );
    },
    progress: {
        color: '#D90429',
    },
});
