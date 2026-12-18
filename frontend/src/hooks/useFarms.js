import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  API_BASE_URL,
  getFarmRisk,
  getFarms,
  registerFarm,
  setUnauthorizedHandler,
  simulateFarmFrost,
} from '../services/api';

const FarmsContext = createContext(null);

export function FarmsProvider({ children }) {
  const { authConfigured, authLoading, isAuthenticated, signOut } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [riskData, setRiskData] = useState(null);
  const [dataSource, setDataSource] = useState(API_BASE_URL ? 'live' : 'demo');
  const [loadingFarms, setLoadingFarms] = useState(true);
  const [loadingRisk, setLoadingRisk] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');
  const [checkedActionsByFarm, setCheckedActionsByFarm] = useState({});

  const canLoadFarms = !authConfigured || isAuthenticated;

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await signOut();
      setFarms([]);
      setSelectedFarmId('');
      setRiskData(null);
      setError(t('errors.sessionExpired'));
      navigate('/login', { replace: true });
    });

    return () => setUnauthorizedHandler(null);
  }, [signOut, navigate, t]);

  const formatApiError = useCallback(
    (err, fallbackText) => {
      if (err?.translationKey) {
        return t(err.translationKey);
      }
      return err?.message || fallbackText;
    },
    [t]
  );

  const loadFarms = useCallback(
    async (preferredId = '') => {
      if (!canLoadFarms) {
        setFarms([]);
        setSelectedFarmId('');
        setRiskData(null);
        setLoadingFarms(false);
        return;
      }

      setLoadingFarms(true);
      setError('');
      try {
        const { farms: list, source } = await getFarms();
        setFarms(list);
        setDataSource(source);

        setSelectedFarmId((currentId) => {
          if (preferredId && list.some((f) => f.farmId === preferredId)) {
            return preferredId;
          }
          if (currentId && list.some((f) => f.farmId === currentId)) {
            return currentId;
          }
          return list[0]?.farmId || '';
        });
      } catch (err) {
        setError(formatApiError(err, t('errors.serverError')));
      } finally {
        setLoadingFarms(false);
      }
    },
    [canLoadFarms, formatApiError, t]
  );

  useEffect(() => {
    if (authLoading) return;

    if (!canLoadFarms) {
      setFarms([]);
      setSelectedFarmId('');
      setRiskData(null);
      setError('');
      setLoadingFarms(false);
      return;
    }

    loadFarms();
  }, [authLoading, canLoadFarms, loadFarms]);

  const selectedFarm = farms.find((f) => f.farmId === selectedFarmId) || null;

  const refreshRisk = useCallback(
    async (farmId = selectedFarmId) => {
      if (!farmId || !canLoadFarms) {
        setRiskData(null);
        return;
      }
      setLoadingRisk(true);
      setError('');
      try {
        const farmObj = farms.find((f) => f.farmId === farmId) || null;
        const { riskData: nextRisk, source } = await getFarmRisk(farmId, farmObj);
        setRiskData(nextRisk);
        setDataSource(source);
      } catch (err) {
        setRiskData(null);
        setError(formatApiError(err, t('errors.serverError')));
      } finally {
        setLoadingRisk(false);
      }
    },
    [selectedFarmId, farms, canLoadFarms, formatApiError, t]
  );

  useEffect(() => {
    if (selectedFarmId && canLoadFarms) {
      refreshRisk(selectedFarmId);
    } else if (!selectedFarmId) {
      setRiskData(null);
    }
  }, [selectedFarmId, canLoadFarms, refreshRisk]);

  const addFarm = useCallback(async (formPayload) => {
    const result = await registerFarm(formPayload);
    setFarms((prev) => {
      const filtered = prev.filter((f) => f.farmId !== result.farm.farmId);
      return [result.farm, ...filtered];
    });
    setSelectedFarmId(result.farmId);
    setDataSource(result.source);
    return result;
  }, []);

  const triggerSimulation = useCallback(async () => {
    if (!selectedFarmId) return null;
    setSimulating(true);
    setError('');
    try {
      const { riskData: simRisk, source } = await simulateFarmFrost(
        selectedFarmId,
        selectedFarm
      );
      setRiskData(simRisk);
      setDataSource(source);
      setCheckedActionsByFarm((prev) => ({ ...prev, [selectedFarmId]: {} }));
      return simRisk;
    } catch (err) {
      setError(formatApiError(err, t('errors.serverError')));
      return null;
    } finally {
      setSimulating(false);
    }
  }, [selectedFarmId, selectedFarm, formatApiError, t]);

  const toggleActionItem = useCallback((farmId, index) => {
    if (!farmId) return;
    setCheckedActionsByFarm((prev) => {
      const farmMap = prev[farmId] || {};
      return {
        ...prev,
        [farmId]: {
          ...farmMap,
          [index]: !farmMap[index],
        },
      };
    });
  }, []);

  const resetActionItems = useCallback((farmId) => {
    if (!farmId) return;
    setCheckedActionsByFarm((prev) => ({ ...prev, [farmId]: {} }));
  }, []);

  return createElement(
    FarmsContext.Provider,
    {
      value: {
        farms,
        selectedFarmId,
        selectedFarm,
        setSelectedFarmId,
        riskData,
        dataSource,
        loadingFarms,
        loadingRisk,
        simulating,
        error,
        checkedActions: checkedActionsByFarm[selectedFarmId] || {},
        loadFarms,
        refreshRisk,
        addFarm,
        triggerSimulation,
        toggleActionItem,
        resetActionItems,
      },
    },
    children
  );
}

export function useFarms() {
  const ctx = useContext(FarmsContext);
  if (!ctx) {
    throw new Error('useFarms must be used within a FarmsProvider');
  }
  return ctx;
}
