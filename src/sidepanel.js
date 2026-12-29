import './styles/panel.css';
import { mountSuiteApp } from './ui/shell.js';
import { createPageBridge } from './utils/page-bridge.js';

const root = document.getElementById('sidepanel-app');
const pageBridge = createPageBridge({ mode: 'sidepanel' });

mountSuiteApp({
  root,
  mode: 'sidepanel',
  pageBridge,
  isPanelOpen: () => true,
});
