import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchZoneFleet } from '../services/fleet';
import { canonicalZoneName } from '../utils/zones';

// Loads the live fleet for a zone and keeps failure separate from an empty zone.
export default function useFleet(target) {
  const key = target ? String(target.id ?? canonicalZoneName(target)) : '';
  const targetRef = useRef(target);
  targetRef.current = target;
  const request = useRef(0);
  const [state, setState] = useState({ status: key ? 'loading' : 'idle', vehicles: [], zone: null, error: '' });

  const load = useCallback(async (forceRefresh = false) => {
    const id = ++request.current;
    const zoneTarget = targetRef.current;
    if (!zoneTarget) {
      setState({ status: 'idle', vehicles: [], zone: null, error: '' });
      return;
    }
    setState((s) => (s.status === 'ready' && forceRefresh ? s : { status: 'loading', vehicles: [], zone: null, error: '' }));
    try {
      const { zone, vehicles } = await fetchZoneFleet(zoneTarget, { forceRefresh });
      if (id === request.current) setState({ status: 'ready', vehicles, zone, error: '' });
    } catch (err) {
      if (id !== request.current) return;
      setState({
        status: err?.status === 401 ? 'auth' : 'error',
        vehicles: [],
        zone: null,
        error: err?.message || 'Could not load vehicles.',
      });
    }
  }, []);

  useEffect(() => {
    setState({ status: key ? 'loading' : 'idle', vehicles: [], zone: null, error: '' });
    load(false);
    return () => { request.current += 1; };
  }, [key, load]);

  return { ...state, reload: () => load(true) };
}
