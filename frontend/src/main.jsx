import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@aws-amplify/ui-react/styles.css';
import App from './App';
import './index.css';
import { configureAmplifyIfReady } from './services/awsConfig';

configureAmplifyIfReady();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
