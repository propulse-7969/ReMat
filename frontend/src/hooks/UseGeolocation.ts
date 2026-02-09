import { useEffect, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';

interface GeolocationPosition {
  lat: number;
  lng: number;
}

interface UseGeolocationReturn {
  location: GeolocationPosition | null;
  error: string | null;
  loading: boolean;
  refetch: () => Promise<void>;
}

/**
 * Custom hook to fetch user's geolocation
 * Uses Capacitor Geolocation on native platforms (iOS/Android)
 * Falls back to browser geolocation API on web
 */
export const useGeolocation = (): UseGeolocationReturn => {
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchLocation = async () => {
    setLoading(true);
    setError(null);

    try {
      // Check if running on native platform (Android/iOS)
      const isNative = Capacitor.isNativePlatform();

      if (isNative) {
        // Use Capacitor Geolocation for native platforms
        const permissions = await Geolocation.checkPermissions();
        
        if (permissions.location !== 'granted') {
          const requested = await Geolocation.requestPermissions();
          if (requested.location !== 'granted') {
            setError('Location permission denied');
            setLoading(false);
            return;
          }
        }

        const position = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });

        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      } else {
        // Use browser geolocation API for web
        if (!navigator.geolocation) {
          setError('Geolocation is not supported by this browser');
          setLoading(false);
          return;
        }

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setLocation({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            });
            setLoading(false);
          },
          (err) => {
            setError(err.message);
            setLoading(false);
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
          }
        );
        return; // Exit early since navigator.geolocation handles loading state
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get location');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocation();
  }, []);

  return {
    location,
    error,
    loading,
    refetch: fetchLocation,
  };
};