import { fetchAuthSession } from 'aws-amplify/auth';
import {
  DEMO_ALERTS_PREVIEW,
  DEMO_FARMS,
  DEMO_RISK_BY_FARM,
  buildDemoRiskForNewFarm,
  buildSimulatedFrostRisk,
} from '../data/mockData';
import { isCognitoConfigured } from './awsConfig';

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim();
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');
export const IS_DEMO_MODE = !API_BASE_URL && !import.meta.env.PROD;

function assertDemoOrThrow() {
  if (import.meta.env.PROD) {
    throw new ApiError('Backend API is not configured in production.', {
      status: 0,
      code: 'API_NOT_CONFIGURED',
      translationKey: 'errors.apiNotConfigured',
    });
  }
}

const DEMO_STORAGE_KEY = 'frost_guard_demo_farms_v1';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', translationKey = 'errors.serverError' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.translationKey = translationKey;
  }
}

function maskPhone(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 4) return 'XXXXXXXXXX';
  return `${'X'.repeat(Math.max(6, digits.length - 4))}${digits.slice(-4)}`;
}

function loadDemoFarms() {
  try {
    const saved = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEMO_FARMS;
}

function saveDemoFarms(farms) {
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(farms));
  } catch {
    // Ignore storage errors
  }
}

export function clearDemoStorage() {
  try {
    sessionStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

async function getBearerToken() {
  if (!isCognitoConfigured()) return null;
  try {
    const session = await fetchAuthSession();
    return session?.tokens?.idToken?.toString() || null;
  } catch {
    return null;
  }
}

async function triggerUnauthorized() {
  if (unauthorizedHandler) {
    try {
      await unauthorizedHandler();
    } catch {
      // Ignore cleanup handler error
    }
  }
}

async function requestJson(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_BASE_URL_NOT_SET');
  }

  const { headers: customHeaders, ...restOptions } = options;
  const headers = {
    'Content-Type': 'application/json',
    ...(customHeaders || {}),
  };

  if (isCognitoConfigured()) {
    const idToken = await getBearerToken();
    if (!idToken) {
      await triggerUnauthorized();
      throw new ApiError('Session expired, please log in again.', {
        status: 401,
        code: 'UNAUTHORIZED',
        translationKey: 'errors.sessionExpired',
      });
    }
    headers.Authorization = `Bearer ${idToken}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...restOptions,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.json();
        detail = body?.message || body?.error || '';
      } catch {
        // Ignore non-JSON error bodies
      }

      if (response.status === 401) {
        await triggerUnauthorized();
        throw new ApiError('Session expired, please log in again.', {
          status: 401,
          code: 'UNAUTHORIZED',
          translationKey: 'errors.sessionExpired',
        });
      }

      if (response.status === 403) {
        throw new ApiError('You do not have permission to view this farm data.', {
          status: 403,
          code: 'FORBIDDEN',
          translationKey: 'errors.forbidden',
        });
      }

      if (response.status === 429) {
        throw new ApiError('Please wait a few minutes before testing again.', {
          status: 429,
          code: 'RATE_LIMITED',
          translationKey: 'errors.rateLimited',
        });
      }

      if (response.status >= 500) {
        throw new ApiError(detail || 'Server error, try again.', {
          status: response.status,
          code: 'SERVER_ERROR',
          translationKey: 'errors.serverError',
        });
      }

      throw new ApiError(detail || `Request failed (${response.status}).`, {
        status: response.status,
        code: `HTTP_${response.status}`,
        translationKey: 'errors.serverError',
      });
    }

    if (response.status === 204) return null;
    return await response.json();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError('Server error, try again.', {
      status: 0,
      code: err?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      translationKey: 'errors.networkError',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * POST /farms
 * Contract Request: { name, phone, lat, lon, crop, stage, irrigation, language, email? }
 * Contract Response: { farmId, emailVerification? }
 */
export async function registerFarm(payload) {
  const trimmedEmail = String(payload.email || '').trim();
  const requestBody = {
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    lat: Number(Number(payload.lat).toFixed(5)),
    lon: Number(Number(payload.lon).toFixed(5)),
    crop: payload.crop,
    stage: payload.stage,
    irrigation: payload.irrigation,
    language: payload.language,
    email: trimmedEmail,
  };

  if (!API_BASE_URL) {
    assertDemoOrThrow();
    const demoId = `farm${Math.floor(100 + Math.random() * 900)}`;
    const demoFarm = {
      ...requestBody,
      phone: maskPhone(requestBody.phone),
      farmId: demoId,
    };
    const current = loadDemoFarms();
    saveDemoFarms([demoFarm, ...current]);

    return {
      farmId: demoId,
      farm: demoFarm,
      emailVerification: 'skipped',
      source: 'demo',
    };
  }

  const data = await requestJson('/farms', {
    method: 'POST',
    body: JSON.stringify(requestBody),
  });

  return {
    farmId: data.farmId,
    farm: { ...requestBody, phone: maskPhone(requestBody.phone), farmId: data.farmId },
    emailVerification: data?.emailVerification || 'skipped',
    source: 'live',
  };
}

/**
 * GET /farms
 * Returns registered farms with live/demo source flag.
 */
export async function getFarms() {
  if (!API_BASE_URL) {
    assertDemoOrThrow();
    return { farms: loadDemoFarms(), source: 'demo' };
  }

  const data = await requestJson('/farms');
  const rawList = Array.isArray(data) ? data : data?.farms || [];
  const farms = rawList.map((farm) => ({
    ...farm,
    phone: farm.phone ? maskPhone(farm.phone) : 'XXXXXXXXXX',
  }));
  return { farms, source: 'live' };
}

/**
 * GET /farms/{id}/risk
 * Returns frost risk assessment & hourly forecast matching M2 contract.
 */
export async function getFarmRisk(farmId, farmDetails = null) {
  if (!API_BASE_URL) {
    assertDemoOrThrow();
    const preset = DEMO_RISK_BY_FARM[farmId];
    if (preset) {
      return { riskData: preset, source: 'demo' };
    }
    const farms = loadDemoFarms();
    const matchedFarm = farmDetails || farms.find((f) => f.farmId === farmId) || { farmId };
    return {
      riskData: buildDemoRiskForNewFarm(matchedFarm),
      source: 'demo',
    };
  }

  const data = await requestJson(`/farms/${encodeURIComponent(farmId)}/risk`);
  return {
    riskData: data,
    source: 'live',
  };
}

/**
 * POST /farms/{id}/simulate
 * Triggers a simulated frost event for testing & demonstration.
 */
export async function simulateFarmFrost(farmId, farmDetails = null) {
  if (!API_BASE_URL) {
    assertDemoOrThrow();
    const farms = loadDemoFarms();
    const matchedFarm = farmDetails || farms.find((f) => f.farmId === farmId) || { farmId };
    return {
      riskData: buildSimulatedFrostRisk(matchedFarm),
      source: 'demo',
    };
  }

  const data = await requestJson(`/farms/${encodeURIComponent(farmId)}/simulate`, {
    method: 'POST',
  });
  return {
    riskData: data,
    source: 'live',
  };
}

/**
 * GET /farms/{id}/alerts
 * Shared integration helper for M4's Alerts module.
 */
export async function getFarmAlerts(farmId) {
  if (!API_BASE_URL) {
    assertDemoOrThrow();
    return {
      alerts: DEMO_ALERTS_PREVIEW.map((item) => ({ ...item, farmId })),
      source: 'demo',
    };
  }

  const data = await requestJson(`/farms/${encodeURIComponent(farmId)}/alerts`);
  const alerts = Array.isArray(data) ? data : data?.alerts || [];
  return { alerts, source: 'live' };
}
