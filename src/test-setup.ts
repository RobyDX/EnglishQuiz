import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// Lazy pages (grammar topics) can take over 1 s to load while the full suite runs in parallel (deploy.bat).
configure({ asyncUtilTimeout: 10000 });

// jsdom does not implement scrollIntoView.
Element.prototype.scrollIntoView = () => {};

// jsdom does not implement window.scrollTo.
window.scrollTo = () => {};