import { Amplify } from 'aws-amplify';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const AWS_REGION = (import.meta.env.VITE_AWS_REGION || '').trim();
const COGNITO_POOL_ID = (import.meta.env.VITE_COGNITO_USER_POOL_ID || '').trim();
const COGNITO_CLIENT_ID = (import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID || '').trim();

let amplifyConfigured = false;
let missingEnvLogged = false;

export function isCognitoConfigured() {
  return Boolean(COGNITO_POOL_ID && COGNITO_CLIENT_ID);
}

export function isBackendConfigured() {
  return Boolean(API_BASE);
}

/**
 * Configures AWS Amplify Auth once before any auth call when Cognito env vars exist.
 * Logs missing environment configuration to the developer console only.
 */
export function configureAmplifyIfReady() {
  if (!missingEnvLogged) {
    const missing = [];
    if (!API_BASE) missing.push('VITE_API_BASE_URL');
    if (!AWS_REGION) missing.push('VITE_AWS_REGION');
    if (!COGNITO_POOL_ID) missing.push('VITE_COGNITO_USER_POOL_ID');
    if (!COGNITO_CLIENT_ID) missing.push('VITE_COGNITO_USER_POOL_CLIENT_ID');

    if (missing.length > 0 && typeof console !== 'undefined') {
      console.warn(
        `[Frost Guard] Missing environment variable(s) in frontend/.env: ${missing.join(', ')}. Restart Vite dev server after updating .env.`
      );
    }
    missingEnvLogged = true;
  }

  if (amplifyConfigured || !isCognitoConfigured()) {
    return false;
  }

  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: COGNITO_POOL_ID,
        userPoolClientId: COGNITO_CLIENT_ID,
        region: AWS_REGION || 'ap-southeast-2',
        loginWith: {
          email: true,
        },
      },
    },
  });
  amplifyConfigured = true;
  return true;
}

export function getAwsReadinessSummary(dataSource = 'demo') {
  const backendLive = isBackendConfigured() && dataSource === 'live';
  const cognitoReady = isCognitoConfigured();

  return [
    {
      service: 'AWS Amplify Hosting',
      purpose: 'Frontend CI/CD build & global edge delivery (amplify.yml)',
      configured: true,
      connected: false,
      statusLabel: 'Hosting spec ready',
    },
    {
      service: 'Amazon Cognito',
      purpose: 'Farmer login & email verification session management',
      configured: cognitoReady,
      connected: false,
      statusLabel: cognitoReady ? 'Pool configured' : 'Awaiting User Pool IDs',
    },
    {
      service: 'Amazon API Gateway + AWS Lambda',
      purpose: 'REST endpoints for farms, weather & frost prediction',
      configured: isBackendConfigured(),
      connected: backendLive,
      statusLabel: backendLive
        ? 'Connected'
        : isBackendConfigured()
        ? 'Configured (Live API ready)'
        : 'Awaiting VITE_API_BASE_URL',
    },
    {
      service: 'Amazon DynamoDB',
      purpose: 'Persistent farm profiles, risk logs & alert history',
      configured: isBackendConfigured(),
      connected: backendLive,
      statusLabel: backendLive ? 'Via M2 backend' : 'Session demo storage',
    },
    {
      service: 'Amazon SNS',
      purpose: 'SMS & WhatsApp frost warning delivery (M4 module)',
      configured: false,
      connected: false,
      statusLabel: 'M4 integration ready',
    },
    {
      service: 'Amazon Polly',
      purpose: 'Hindi & Marathi spoken frost warnings',
      configured: false,
      connected: false,
      statusLabel: 'Browser speech demo active',
    },
    {
      service: 'Amazon Translate',
      purpose: 'Dynamic regional advisory localization (mr / hi / en)',
      configured: false,
      connected: false,
      statusLabel: 'Prepared via language tags',
    },
  ];
}
